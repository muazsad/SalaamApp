-- Parents report an absence, and an admin decides whether it is excused (section 18 of docs/SPEC.md).

create type public.report_status as enum ('waiting', 'excused', 'not_excused');

create table public.absence_reports (
  id          uuid primary key,                     -- made by the app, so that the same report is not sent twice
  student_id  uuid not null references public.students (id) on delete cascade,
  first_day   date not null,
  last_day    date not null,                        -- the same as the first for one day
  reason      text not null check (length(trim(reason)) between 1 and 200),
  status      public.report_status not null default 'waiting',
  reported_by uuid references public.profiles (id) on delete set null,
  reported_at timestamptz not null default now(),
  decided_by  uuid references public.profiles (id) on delete set null,
  decided_at  timestamptz,
  constraint days_in_order check (last_day - first_day between 0 and 60)
);
create index on public.absence_reports (student_id, last_day);
create index on public.absence_reports (reported_by);
create index on public.absence_reports (decided_by);

alter table public.absence_reports enable row level security;
revoke all on public.absence_reports from public, anon, authenticated;
grant  all on public.absence_reports to service_role;
grant select on public.absence_reports to authenticated;    -- written only by the functions below

create policy "teachers and parents read" on public.absence_reports for select to authenticated
  using (private.can_view_student(student_id));

-- A parent ------------------------------------------------------------------------

/** Whether the person who asks is a parent of this student. A teacher or an admin is not, unless it is their child. */
create function private.is_parent_of(p_student_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from public.guardians where student_id = p_student_id and profile_id = (select auth.uid()));
$$;

-- Sent again after an answer got lost, it is the same report: with what was corrected in between, as long as
-- nobody has decided.
create function private.report_absence(p_id uuid, p_student_id uuid, p_first_day date, p_last_day date, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  today constant date := private.school_today();
  sent  public.absence_reports;
begin
  if not private.is_parent_of(p_student_id) then
    raise exception 'Only a parent can report an absence.' using errcode = '42501';
  end if;
  -- Two parents, or two phones, one after the other.
  perform from public.students where id = p_student_id for no key update;

  select * into sent from public.absence_reports where id = p_id;
  if found then
    if sent.reported_by is distinct from auth.uid() or sent.student_id <> p_student_id then
      raise exception 'This is another report.' using errcode = '42501';
    end if;
    if (sent.first_day, sent.last_day, sent.reason) = (p_first_day, p_last_day, trim(p_reason)) then
      return;
    end if;
    if sent.status <> 'waiting' then
      raise exception 'The school has decided already.' using errcode = 'CP004';
    end if;
  end if;

  if p_first_day < today or p_last_day < p_first_day or p_last_day > today + 60 then
    raise exception 'An absence can be reported for today and the next 60 days.' using errcode = '22023';
  end if;
  if exists (select from public.students where id = p_student_id and left_on <= p_first_day) then
    raise exception 'The student has left the school.' using errcode = '22023';
  end if;
  if exists (
    select from public.absence_reports
    where student_id = p_student_id and id <> p_id and status <> 'not_excused' and first_day <= p_last_day and last_day >= p_first_day
  ) then
    raise exception 'There is a report for one of these days already.' using errcode = 'CP003';
  end if;

  insert into public.absence_reports (id, student_id, first_day, last_day, reason, reported_by)
  values (p_id, p_student_id, p_first_day, p_last_day, trim(p_reason), auth.uid())
  on conflict (id) do update set first_day = excluded.first_day, last_day = excluded.last_day, reason = excluded.reason;
end;
$$;

-- While the school has not decided, or the first day is still to come. Taken back a second time it does nothing.
create function private.take_back_absence(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  sent public.absence_reports;
begin
  select * into sent from public.absence_reports where id = p_id for update;
  if not found then
    return;
  end if;
  if not private.is_parent_of(sent.student_id) then
    raise exception 'Only a parent can take a report back.' using errcode = '42501';
  end if;
  if sent.status <> 'waiting' and sent.first_day <= private.school_today() then
    raise exception 'The school has decided already.' using errcode = 'CP004';
  end if;
  delete from public.absence_reports where id = p_id;
end;
$$;

-- An admin ------------------------------------------------------------------------
-- `p_from` is what the admin saw. When another admin has decided something else meanwhile, nothing changes.
--
-- Excused also goes into the attendance: for every day up to today on which the student is marked absent, and for
-- today when nobody has marked them yet. Someone who is marked present or late was there, whatever a report says.
-- For the days to come, the attendance screen starts from the report.

create function private.decide_absence(p_id uuid, p_from public.report_status, p_to public.report_status) returns void
language plpgsql security definer set search_path = '' as $$
declare
  today  constant date := private.school_today();
  report public.absence_reports;
begin
  if not private.is_admin() then
    raise exception 'Only an admin can decide about an absence.' using errcode = '42501';
  end if;
  if p_to = 'waiting' then
    raise exception 'A decision is excused or not excused.' using errcode = '22023';
  end if;
  select * into report from public.absence_reports where id = p_id for update;
  if not found then
    raise exception 'The report was taken back.' using errcode = 'P0002';
  end if;
  if report.status = p_to then
    return;
  end if;
  if report.status <> p_from then
    raise exception 'Someone else has decided already.' using errcode = 'CP004';
  end if;
  update public.absence_reports set status = p_to, decided_by = auth.uid(), decided_at = now() where id = p_id;

  if p_to = 'excused' then
    update public.attendance set status = 'excused'
    where student_id = report.student_id and day between report.first_day and least(report.last_day, today) and status = 'absent';
    if today between report.first_day and report.last_day and private.is_school_day(today)
       and cardinality(private.days_of(report.student_id, array[today])) > 0 then
      insert into public.attendance (student_id, day, status) values (report.student_id, today, 'excused')
      on conflict do nothing;
    end if;
  end if;
end;
$$;

create function public.report_absence(p_id uuid, p_student_id uuid, p_first_day date, p_last_day date, p_reason text) returns void
language sql security invoker set search_path = '' as $$
  select private.report_absence(p_id, p_student_id, p_first_day, p_last_day, p_reason);
$$;
create function public.take_back_absence(p_id uuid) returns void
language sql security invoker set search_path = '' as $$
  select private.take_back_absence(p_id);
$$;
create function public.decide_absence(p_id uuid, p_from public.report_status, p_to public.report_status) returns void
language sql security invoker set search_path = '' as $$
  select private.decide_absence(p_id, p_from, p_to);
$$;

revoke execute on function
  private.is_parent_of(uuid),
  private.report_absence(uuid, uuid, date, date, text), public.report_absence(uuid, uuid, date, date, text),
  private.take_back_absence(uuid), public.take_back_absence(uuid),
  private.decide_absence(uuid, public.report_status, public.report_status),
  public.decide_absence(uuid, public.report_status, public.report_status)
from public, anon, authenticated;
grant execute on function
  private.report_absence(uuid, uuid, date, date, text), public.report_absence(uuid, uuid, date, date, text),
  private.take_back_absence(uuid), public.take_back_absence(uuid),
  private.decide_absence(uuid, public.report_status, public.report_status),
  public.decide_absence(uuid, public.report_status, public.report_status)
to authenticated;
