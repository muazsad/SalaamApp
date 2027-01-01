-- Messages about reported absences (section 5 of docs/SPEC.md): to the admins when a parent reports one, and to that
-- parent when an admin has decided. They use the same queue and the same sender as everything else.
--
-- What they say can be read on a locked phone. So they never hold the reason, and nothing here reads it.

alter type public.message_kind add value 'absence_report';     -- to admins
alter type public.message_kind add value 'absence_decision';   -- to the parent who reported it

-- These messages are about a report, and not about a day: two reports can start on the same day. Without a day the
-- rule of one message for each person, student, day and kind does not touch them, and they get a rule of their own.
alter table public.messages
  add column report_id uuid references public.absence_reports (id) on delete cascade,
  alter column day drop not null,
  add constraint about_a_day_or_a_report check ((day is null) = (report_id is not null)),
  add constraint once_for_each_report unique (report_id, profile_id, kind);

-- Queued by the database itself, so that a message always matches what was saved.
-- The last message a parent gets must be the decision that stands. So there is one row for it, which a new decision
-- writes over and makes new again. The sender may just be sending the old one: it marks only rows with attempts > 0,
-- so it leaves the new decision alone, and two minutes is longer than one run of it can take.
create function private.queue_report_notices() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  child text;
  days  text;
begin
  select full_name into child from public.students where id = new.student_id;

  if new.status = 'waiting' then
    insert into public.messages (profile_id, student_id, report_id, kind, title, body, send_after)
    select profile_id, new.student_id, new.id, 'absence_report',
           'Absence reported for ' || child,
           'Open the app to see the days and to answer.',
           now() + interval '2 minutes'
    from public.staff where is_admin and is_active and profile_id is distinct from new.reported_by;
    return null;
  end if;

  delete from public.messages                        -- nothing left for admins to answer
  where report_id = new.id and kind = 'absence_report' and sent_at is null;

  -- Nobody is told of what they decided themselves. An older decision, by someone else, must not go out either.
  if new.reported_by is null or new.reported_by is not distinct from new.decided_by then
    delete from public.messages where report_id = new.id and kind = 'absence_decision';
    return null;
  end if;

  days := to_char(new.first_day, 'FMDay FMDD FMMonth')
    || case when new.last_day > new.first_day then to_char(new.last_day, '" to "FMDay FMDD FMMonth') else '' end || '.';
  insert into public.messages (profile_id, student_id, report_id, kind, title, body, send_after)
  values (new.reported_by, new.student_id, new.id, 'absence_decision',
          child || case new.status when 'excused' then ': absence excused' else ': absence not excused' end,
          days || case new.status when 'excused' then '' else ' If you have a question, please contact the school.' end,
          now() + interval '2 minutes')
  on conflict (report_id, profile_id, kind) do update
    set title = excluded.title, body = excluded.body, send_after = excluded.send_after,
        sent_at = null, attempts = 0, last_error = null;
  return null;
end;
$$;
revoke execute on function private.queue_report_notices() from public, anon, authenticated;

create trigger queue_report_notices_new
after insert on public.absence_reports
for each row when (new.status = 'waiting') execute function private.queue_report_notices();

create trigger queue_report_notices_decided
after update of status on public.absence_reports
for each row when (new.status <> old.status) execute function private.queue_report_notices();

-- What a refusal says -----------------------------------------------------------------------------------
-- When a row breaks a rule of its table, the database's own error repeats the whole row, and writes it to its log.
-- It does so for a function that runs with the owner's rights, and not for someone whom the access rules hold back.
-- So a reason that was too long stood in the log. The two functions that write reports now refuse whatever the table
-- would, before it gets there, in words of their own. They are the ones from 0015 but for those lines.

create or replace function private.report_absence(p_id uuid, p_student_id uuid, p_first_day date, p_last_day date, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  today constant date := private.school_today();
  sent  public.absence_reports;
begin
  if not private.is_parent_of(p_student_id) then
    raise exception 'Only a parent can report an absence.' using errcode = '42501';
  end if;
  if p_id is null or p_first_day is null or p_last_day is null then
    raise exception 'A report needs an id, a first day and a last day.' using errcode = '22023';
  end if;
  if p_reason is null or length(trim(p_reason)) not between 1 and 200 then
    raise exception 'A reason has 1 to 200 letters.' using errcode = '23514';
  end if;
  -- Two parents, or two phones, one after the other.
  perform from public.students where id = p_student_id for no key update;

  -- Locked, because an admin may be deciding about it right now. What they excuse is what they saw.
  select * into sent from public.absence_reports where id = p_id for update;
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

create or replace function private.decide_absence(p_id uuid, p_from public.report_status, p_to public.report_status) returns void
language plpgsql security definer set search_path = '' as $$
declare
  today  constant date := private.school_today();
  report public.absence_reports;
begin
  if not private.is_admin() then
    raise exception 'Only an admin can decide about an absence.' using errcode = '42501';
  end if;
  if p_to is null or p_to = 'waiting' then
    raise exception 'A decision is excused or not excused.' using errcode = '22023';
  end if;
  select * into report from public.absence_reports where id = p_id for update;
  if not found then
    raise exception 'The report was taken back.' using errcode = 'P0002';
  end if;
  if report.status = p_to then
    return;
  end if;
  if report.status is distinct from p_from then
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
