-- Schedules, such as Full time and Quran only (section 17 of docs/SPEC.md): which days some students come,
-- and when they start. Everyone else comes on every school day, when the school starts.

alter table public.school_settings add column starts_at time not null default '08:00';

create table public.schedules (
  id        uuid primary key default gen_random_uuid(),
  name      text not null check (length(trim(name)) between 1 and 100),
  days      smallint[] not null check (cardinality(days) between 1 and 7 and days <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]),  -- 1 is Monday
  starts_at time not null
);
create unique index schedules_name_key on public.schedules (lower(trim(name)));

-- Without one, the student comes on every school day.
alter table public.students add column schedule_id uuid references public.schedules (id) on delete set null;
create index on public.students (schedule_id);

alter table public.schedules enable row level security;
revoke all on public.schedules from public, anon, authenticated;
grant  all on public.schedules to service_role;
grant select, insert, update, delete on public.schedules to authenticated;

create policy "everyone reads" on public.schedules for select to authenticated
  using (true);
create policy "admins write" on public.schedules for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- Who comes when -----------------------------------------------------------------
-- For everyone in a class on one day: 'now' for a student whose attendance can be taken, 'later' for one who
-- starts later today than the first ones, and 'not_today' for one who does not come on this day of the week.
--
-- When nobody comes that day, as on a Friday on which the class meets all the same, it is 'now' for everyone.
-- With the caller's own rights, so that a teacher is told about their own classes only.

create function private.who_comes(p_class_id uuid, p_day date, p_today date, p_clock time)
returns table (student_id uuid, comes text, starts_at time)
language sql stable security invoker set search_path = '' as $$
  with pupils as (
    select s.id,
           extract(isodow from p_day)::smallint = any (coalesce(own.days, school.school_days))
             and extract(isodow from p_day)::smallint = any (school.school_days) as has_class,
           coalesce(own.starts_at, school.starts_at) as starts_at
    from public.students s
    cross join public.school_settings school
    left join public.schedules own on own.id = s.schedule_id
    where s.class_id = p_class_id and (s.left_on is null or s.left_on > p_day)
  ), compared as (
    select p.*, min(p.starts_at) filter (where p.has_class) over () as first_start  -- null when nobody comes
    from pupils p
  )
  select c.id,
         case
           when c.first_start is null then 'now'
           when not c.has_class then 'not_today'
           when p_day = p_today and c.starts_at > c.first_start and c.starts_at - p_clock > interval '30 minutes' then 'later'
           else 'now'
         end,
         c.starts_at
  from compared c;
$$;

create function public.who_comes(p_class_id uuid, p_day date)
returns table (student_id uuid, comes text, starts_at time)
language sql stable security invoker set search_path = '' as $$
  select w.*
  from public.school_settings s
  cross join lateral private.who_comes(p_class_id, p_day, private.school_today(), (now() at time zone s.time_zone)::time) as w;
$$;

revoke execute on function private.who_comes(uuid, date, date, time), public.who_comes(uuid, date) from public, anon, authenticated;
grant  execute on function private.who_comes(uuid, date, date, time), public.who_comes(uuid, date) to authenticated;

-- What is still to be entered -----------------------------------------------------
-- As in 0011, except that it does not wait for a student who is not expected yet, or not today. So a class of which
-- nobody comes today is done, although its teacher can still take attendance.

create or replace function private.class_progress()
returns table (
  class_id      uuid,
  class         text,
  teachers      text[],        -- the names that parents see
  no_attendance integer,       -- how many students have none
  no_lesson     text[]         -- who is here, as far as we know, and has nothing recorded
)
language plpgsql stable security definer set search_path = '' as $$
declare
  today constant date := private.school_today();
begin
  if not private.is_admin() then
    raise exception 'Only an admin can ask what is still to be entered.' using errcode = '42501';
  end if;
  if not private.is_school_day(today) then
    return;
  end if;
  return query
    select c.id, c.name,
           array(
             select st.display_name
             from public.class_teachers ct
             join public.staff st on st.profile_id = ct.teacher_id and st.is_active
             where ct.class_id = c.id
             order by st.display_name
           ),
           count(*) filter (where a.status is null and w.comes = 'now' and comes_today)::integer,
           coalesce(array_agg(s.full_name order by s.full_name, s.id) filter (
             where (a.status in ('present', 'late') or a.status is null and w.comes = 'now' and comes_today)
               and exists (select from public.student_setup su where su.student_id = s.id)
               and not exists (select from public.recitations r where r.student_id = s.id and r.day = today)
           ), '{}')
    from public.classes c
    cross join lateral public.who_comes(c.id, today) as w
    join public.students s on s.id = w.student_id
    left join public.attendance a on a.student_id = s.id and a.day = today
    cross join lateral (select cardinality(private.days_of(s.id, array[today])) > 0 as comes_today) as expected
    group by c.id, c.name
    order by c.name;
end;
$$;

-- The early warnings --------------------------------------------------------------
-- Only the days on which the student comes count. When a schedule changes, or someone moves to another one, the
-- days before that go by the old one. Only a first schedule counts for the days before it as well: most likely the
-- student came like that already, and nobody had told the app. The app cannot read or change this.

create table public.earlier_days (
  student_id uuid not null references public.students on delete cascade,
  until      date not null,                         -- the day of the change, which goes by the new days
  days       smallint[],                            -- null for every school day
  is_first   boolean not null default false,        -- the days of a first schedule, which may still change that day
  primary key (student_id, until)
);

alter table public.earlier_days enable row level security;
revoke all on public.earlier_days from public, anon, authenticated;
grant  all on public.earlier_days to service_role;

-- The first change of a day counts: what was chosen in between was never used.
create function private.remember_earlier_days() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  today constant date := private.school_today();
  first boolean;
begin
  if tg_table_name = 'schedules' then
    insert into public.earlier_days as e (student_id, until, days)
    select s.id, today, old.days from public.students s where s.schedule_id = old.id
    on conflict (student_id, until) do update set days = new.days where e.is_first;
    return coalesce(new, old);
  end if;

  first := old.schedule_id is null and not exists (select from public.earlier_days e where e.student_id = old.id);
  insert into public.earlier_days as e (student_id, until, days, is_first)
  values (old.id, today, (select s.days from public.schedules s where s.id = case when first then new.schedule_id else old.schedule_id end), first)
  on conflict (student_id, until) do update
    set days = (select s.days from public.schedules s where s.id = new.schedule_id) where e.is_first;
  if new.schedule_id is null then                   -- a slip: as if there had never been one
    delete from public.earlier_days e where e.student_id = old.id and e.until = today and e.is_first;
  end if;
  return new;
end;
$$;
revoke execute on function private.remember_earlier_days() from public, anon, authenticated;

create trigger remember_earlier_days before update of schedule_id on public.students
  for each row when (old.schedule_id is distinct from new.schedule_id) execute function private.remember_earlier_days();
create trigger remember_earlier_days before update of days on public.schedules
  for each row when (old.days is distinct from new.days) execute function private.remember_earlier_days();
create trigger remember_days_of_deleted before delete on public.schedules
  for each row execute function private.remember_earlier_days();

create or replace function private.days_of(p_student_id uuid, p_days date[]) returns date[]
language sql stable set search_path = '' as $$
  select case when own.days is null
      and not exists (select from public.times_away a where a.student_id = p_student_id)
      and not exists (select from public.earlier_days e where e.student_id = p_student_id) then p_days
  else array(
    select d from unnest(p_days) as d
    left join lateral (
      select e.until, e.days from public.earlier_days e where e.student_id = p_student_id and e.until > d order by e.until limit 1
    ) as earlier on true
    where extract(isodow from d)::smallint = any (case when earlier.until is null then own.days else earlier.days end) is not false
      and not exists (select from public.times_away a where a.student_id = p_student_id and d >= a.left_on and d < a.back_on)
    order by d desc
  ) end
  from public.students s
  left join public.schedules own on own.id = s.schedule_id
  where s.id = p_student_id;
$$;
