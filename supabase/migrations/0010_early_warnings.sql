-- Early warnings and school breaks (section 15 of docs/SPEC.md).

-- School breaks ------------------------------------------------------------------
-- Holidays, so that they do not count as days on which a student did nothing.

create table public.school_breaks (
  id        uuid primary key default gen_random_uuid(),
  name      text not null check (length(trim(name)) between 1 and 100),
  starts_on date not null,
  ends_on   date not null,                          -- the last day without school
  -- A year typed wrong would silence every warning, so a break is never longer than a year.
  constraint days_in_order check (ends_on - starts_on between 0 and 366)
);

alter table public.school_breaks enable row level security;
revoke all on public.school_breaks from public, anon, authenticated;
grant  all on public.school_breaks to service_role;
grant select, insert, update, delete on public.school_breaks to authenticated;

create policy "everyone reads" on public.school_breaks for select to authenticated
  using (true);
create policy "admins write" on public.school_breaks for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- Students who were away -----------------------------------------------------------
-- When a student who had left comes back, the days in between do not count either. The app cannot read or
-- change this: it follows from `left_on`.

create table public.times_away (
  student_id uuid not null references public.students on delete cascade,
  left_on    date not null,
  back_on    date not null,                         -- the first day back
  primary key (student_id, left_on)
);

alter table public.times_away enable row level security;
revoke all on public.times_away from public, anon, authenticated;
grant  all on public.times_away to service_role;

create function private.remember_time_away() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  today constant date := private.school_today();
begin
  if old.left_on < today and (new.left_on is null or new.left_on > today) then
    insert into public.times_away (student_id, left_on, back_on) values (new.id, old.left_on, today)
    on conflict (student_id, left_on) do update set back_on = excluded.back_on;
  end if;
  return null;
end;
$$;

create trigger remember_time_away
  after update of left_on on public.students
  for each row execute function private.remember_time_away();

-- Out of these school days, latest first, the ones on which the student was at the school.
create function private.days_of(p_student_id uuid, p_days date[]) returns date[]
language sql stable set search_path = '' as $$
  select case when exists (select from public.times_away a where a.student_id = p_student_id) then array(
    select d from unnest(p_days) as d
    where not exists (select from public.times_away a where a.student_id = p_student_id and d >= a.left_on and d < a.back_on)
    order by d desc
  ) else p_days end;
$$;

revoke execute on function private.remember_time_away(), private.days_of(uuid, date[]) from public, anon, authenticated;

-- The warnings -------------------------------------------------------------------
-- One row for each student with at least one. What is fine is null, or an empty list.
--
-- With the owner's rights, once it is known that an admin asks: otherwise the database would ask the access
-- rules about each lesson.

create function private.early_warnings()
returns table (
  student_id uuid,
  last_sabaq date,                          -- null when there is none
  no_sabaq   integer,                       -- for how many school days
  unheard    smallint[],                    -- finished juz that were not heard for too long
  fails      public.recitation_kind[]       -- what was Fail every time lately
)
language plpgsql stable security definer set search_path = '' as $$
declare
  sabaq_limit constant integer := 7;        -- school days without a new sabaq
  juz_limit   constant integer := 21;       -- a juz may wait this long, and no longer
  in_a_row    constant integer := 3;        -- Fails
  today       constant date := private.school_today();
  zone        constant text := (select time_zone from public.school_settings);
  school_days date[];                       -- the ones before today, the latest first
begin
  if not private.is_admin() then
    raise exception 'Only an admin can ask for the early warnings.' using errcode = '42501';
  end if;

  -- More than a year back is the same as a year: it only makes the number of days stand still.
  school_days := array(
    select d::date
    from generate_series(today - 400, today - 1, interval '1 day') as d
    where extract(isodow from d)::smallint = any (select unnest(s.school_days) from public.school_settings s)
      and not exists (select from public.school_breaks b where d::date between b.starts_on and b.ends_on)
    order by d desc
  );

  return query
    with known as (
      select s.id, s.full_name, sabaq.day as sabaq_day,
             -- Lessons can be entered for earlier days, also from before the student was added.
             coalesce(sabaq.day, (s.created_at at time zone zone)::date) as sabaq_since,
             exists (
               select from public.next_portions n
               where n.student_id = s.id and n.kind = 'juz_test' and n.due_on >= today
             ) as has_test,
             (select count(*) from public.finished_juz f where f.student_id = s.id) = 30 as has_all,
             private.days_of(s.id, school_days) as days
      from public.students s
      left join lateral (
        select r.day from public.recitations r
        where r.student_id = s.id and r.kind = 'sabaq'
        order by r.day desc
        limit 1
      ) as sabaq on true
      where s.left_on is null or s.left_on > today
    ), found as (
      select k.id, k.full_name, k.sabaq_day,
             -- So many school days lie after it when it was before the last so many of them.
             case when not k.has_test and not k.has_all and k.sabaq_since < k.days[sabaq_limit]
                  then (select count(*)::integer from unnest(k.days) as d where d > k.sabaq_since) end as sabaq_days,
             case when k.has_test then '{}' else array(
               select f.juz
               from public.finished_juz f
               left join lateral (
                 select r.day from public.recitations r
                 where r.student_id = f.student_id and r.juz = f.juz and r.kind in ('dhor', 'juz_test')
                 order by r.day desc
                 limit 1
               ) as heard on true
               where f.student_id = k.id and greatest(heard.day, f.finished_on) < k.days[juz_limit + 1]
               order by f.juz
             ) end as juz,
             array(
               select which.kind
               from unnest('{sabaq, sabaq_para, dhor}'::public.recitation_kind[]) with ordinality as which (kind, n)
               cross join lateral (
                 select count(*) filter (where latest.result = 'fail') as failed
                 from (
                   select r.result from public.recitations r
                   where r.student_id = k.id and r.kind = which.kind
                   order by r.day desc, r.slot desc
                   limit in_a_row
                 ) as latest
               ) as lately
               where lately.failed = in_a_row
               order by which.n
             ) as failing
      from known k
    )
    select f.id, f.sabaq_day, f.sabaq_days, f.juz, f.failing
    from found f
    where f.sabaq_days is not null or cardinality(f.juz) > 0 or cardinality(f.failing) > 0
    order by f.full_name, f.id;
end;
$$;

create function public.early_warnings()
returns table (student_id uuid, last_sabaq date, no_sabaq integer, unheard smallint[], fails public.recitation_kind[])
language sql stable security invoker set search_path = '' as $$
  select * from private.early_warnings();
$$;

revoke execute on function private.early_warnings(), public.early_warnings() from public, anon, authenticated;
grant  execute on function private.early_warnings(), public.early_warnings() to authenticated;
