-- Quick with 60 students in a class and a year of lessons (section 20 of docs/SPEC.md). Nobody may read or change
-- anything more or less than before: supabase/tests/27_same_access.sql compares the rules below with the old ones.

-- Who may see what, asked once ---------------------------------------------------
-- The access rules called a function for each row, such as can_view_student. One call takes about a seventh of a
-- millisecond, and a class list reads thousands of rows. Now the database makes the list of this person's students
-- once for each table it reads, and looks every row up in it.
--
-- The old functions stay. The functions that save ask them about a single student, for which they are quick enough.

/** The students in the classes of the teacher who asks. Nobody, for a teacher who is not active any more. */
create function private.taught_students() returns setof uuid
language sql stable security definer set search_path = '' rows 100 as $$
  select s.id
  from public.class_teachers ct
  join public.staff st on st.profile_id = ct.teacher_id
  join public.students s on s.class_id = ct.class_id
  where ct.teacher_id = (select auth.uid()) and st.is_active;
$$;

/** The children of the parent who asks. */
create function private.own_children() returns setof uuid
language sql stable security definer set search_path = '' rows 10 as $$
  select student_id from public.guardians where profile_id = (select auth.uid());
$$;

revoke execute on function private.taught_students(), private.own_children() from public, anon, authenticated;
grant  execute on function private.taught_students(), private.own_children() to authenticated, service_role;

-- For an admin the first line is enough, and the lists are never made. It also has to come first, and not be a list
-- of everyone: a student who is being added is in no list yet.

alter policy "teachers and parents read" on public.students using (
    (select private.is_admin())
    or id in (select private.taught_students())
    or id in (select private.own_children())
  );
alter policy "teachers and parents read" on public.student_setup using (
    (select private.is_admin())
    or student_id in (select private.taught_students())
    or student_id in (select private.own_children())
  );
alter policy "teachers and parents read" on public.finished_juz using (
    (select private.is_admin())
    or student_id in (select private.taught_students())
    or student_id in (select private.own_children())
  );
alter policy "teachers and parents read" on public.attendance using (
    (select private.is_admin())
    or student_id in (select private.taught_students())
    or student_id in (select private.own_children())
  );
alter policy "teachers and parents read" on public.recitations using (
    (select private.is_admin())
    or student_id in (select private.taught_students())
    or student_id in (select private.own_children())
  );
alter policy "teachers and parents read" on public.next_portions using (
    (select private.is_admin())
    or student_id in (select private.taught_students())
    or student_id in (select private.own_children())
  );
alter policy "teachers and parents read" on public.course_students using (
    (select private.is_admin())
    or student_id in (select private.taught_students())
    or student_id in (select private.own_children())
  );
alter policy "teachers and parents read" on public.grades using (
    (select private.is_admin())
    or student_id in (select private.taught_students())
    or student_id in (select private.own_children())
  );
alter policy "teachers and parents read" on public.absence_reports using (
    (select private.is_admin())
    or student_id in (select private.taught_students())
    or student_id in (select private.own_children())
  );

alter policy "teachers write" on public.student_setup
  using ((select private.is_admin()) or student_id in (select private.taught_students()))
  with check ((select private.is_admin()) or student_id in (select private.taught_students()));
alter policy "teachers write" on public.finished_juz
  using ((select private.is_admin()) or student_id in (select private.taught_students()))
  with check ((select private.is_admin()) or student_id in (select private.taught_students()));
alter policy "teachers write" on public.attendance
  using ((select private.is_admin()) or student_id in (select private.taught_students()))
  with check ((select private.is_admin()) or student_id in (select private.taught_students()));
alter policy "teachers write" on public.recitations
  using ((select private.is_admin()) or student_id in (select private.taught_students()))
  with check ((select private.is_admin()) or student_id in (select private.taught_students()));
alter policy "teachers write" on public.next_portions
  using ((select private.is_admin()) or student_id in (select private.taught_students()))
  with check ((select private.is_admin()) or student_id in (select private.taught_students()));

-- "is not null" because of messages that are about no student (0018): nobody reads those.
alter policy "teachers check alerts went out" on public.messages
  using (student_id is not null and ((select private.is_admin()) or student_id in (select private.taught_students())));

alter policy "teachers only" on public.recitation_mistakes
  using ((select private.is_admin()) or exists (
    select from public.recitations r where r.id = recitation_id and r.student_id in (select private.taught_students())
  ))
  with check ((select private.is_admin()) or exists (
    select from public.recitations r where r.id = recitation_id and r.student_id in (select private.taught_students())
  ));

-- Indexes -----------------------------------------------------------------------

-- The alerts of one student on one day, for the class list and for every absence that is marked. And all messages of
-- one day, for the sender. Without it, both looked through every message of the year.
create index on public.messages (day, student_id);

-- The sender reads the lessons of today every minute, from the message time until midnight.
create index on public.recitations (day);

-- What is still to be sent. A message to a parent without the app is never sent: after five tries it is left alone. The
-- old index kept all of those, and the sender went through them every minute.
create index messages_to_send on public.messages (send_after) where sent_at is null and attempts < 5;
drop index public.messages_send_after_idx;

-- When each juz was last heard -------------------------------------------------------
-- As in 0006, except that the second time a juz was heard is only sent when the first was on the day itself. The app
-- needs it only then: the record that is being corrected is always one of that day, and every other one counts.
-- For a class of 60 this was more than half of everything the class list loads.

create or replace function public.juz_heard(p_class_id uuid, p_day date, p_student_id uuid default null)
returns table (student_id uuid, heard jsonb)
language sql stable security invoker set search_path = '' set enable_bitmapscan = off as $$
  select s.id, jsonb_agg(jsonb_build_object('recitation_id', r.id, 'juz', r.juz, 'day', r.day) order by r.day desc, r.juz)
  from public.students s
  cross join generate_series(1, 30) as every (juz)
  cross join lateral (
    select latest.*, row_number() over (order by latest.day desc) as nth, max(latest.day) over () as last_day
    from (
      select one.id, one.juz, one.day
      from public.recitations one
      where one.student_id = s.id and one.juz = every.juz and one.kind in ('dhor', 'juz_test') and one.day <= p_day
      order by one.day desc
      limit 2
    ) as latest
  ) as r
  where s.class_id = p_class_id and (p_student_id is null or s.id = p_student_id) and (r.nth = 1 or r.last_day = p_day)
  group by s.id;
$$;

-- The early warnings ------------------------------------------------------------------
-- As in 0010 but for one word, "materialized". Without it, the database worked out the school days of a student again
-- for each of their finished juz.

create or replace function private.early_warnings()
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
    with known as materialized (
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
