-- School grades (section 14 of docs/SPEC.md): the classes students take at the online school, such as math,
-- who takes which, and every grade.
--
-- People only read the grades table. They write through save_grade and delete_grade at the end of this file, so
-- nobody can backdate a grade, change an old one, or enter one in another person's name.

create table public.courses (                       -- "school classes" on the screens
  id   uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 100)
);
-- "math" beside "Math" would split the grades over two school classes.
create unique index courses_name_key on public.courses (lower(trim(name)));

create table public.course_students (
  student_id uuid not null references public.students (id) on delete cascade,
  course_id  uuid not null references public.courses (id) on delete restrict,
  primary key (student_id, course_id)
);
create index on public.course_students (course_id);

-- Not tied to course_students: a student who stops taking a class keeps its grades.
create table public.grades (
  id               uuid primary key default gen_random_uuid(),
  student_id       uuid not null references public.students (id) on delete cascade,
  course_id        uuid not null references public.courses (id) on delete restrict,
  day              date not null default private.school_today(),
  -- Null means that nothing new was entered that day, which is not zero. The last known number still counts.
  grade            numeric(4, 1) check (grade between 0 and 100),
  percent_complete smallint check (percent_complete between 0 and 100),
  missing_work     smallint check (missing_work between 0 and 999),
  recorded_by      uuid references public.profiles (id) on delete set null,
  updated_at       timestamptz not null default now(),   -- when it was entered or last corrected
  unique (student_id, course_id, day),
  constraint something_entered check (num_nonnulls(grade, percent_complete, missing_work) > 0)
);

-- Access rules ---------------------------------------------------------------

alter table public.courses         enable row level security;
alter table public.course_students enable row level security;
alter table public.grades          enable row level security;

revoke all on public.courses, public.course_students, public.grades from public, anon, authenticated;
grant  all on public.courses, public.course_students, public.grades to service_role;
grant select on public.courses, public.course_students, public.grades to authenticated;
-- A school class is renamed, never deleted. Who takes it is added and taken away, never changed.
grant insert, update on public.courses to authenticated;
grant insert, delete on public.course_students to authenticated;

-- Staff, and the parents of a student who takes it.
create function private.can_view_course(p_course_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_staff() or exists (
    select 1
    from public.course_students cs
    join public.guardians g on g.student_id = cs.student_id
    where cs.course_id = p_course_id and g.profile_id = (select auth.uid())
  );
$$;
revoke execute on function private.can_view_course(uuid) from public;
grant execute on function private.can_view_course(uuid) to authenticated, service_role;

create policy "staff and parents read" on public.courses for select to authenticated
  using (private.can_view_course(id));
create policy "admins write" on public.courses for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "teachers and parents read" on public.course_students for select to authenticated
  using (private.can_view_student(student_id));
create policy "admins write" on public.course_students for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "teachers and parents read" on public.grades for select to authenticated
  using (private.can_view_student(student_id));

-- Entering a grade -------------------------------------------------------------
-- One call, for today only, and today is the server's. The last save wins, but only for the numbers that
-- were changed: someone who enters the percentage must not wipe out a grade that they have not seen.
--
-- These two run with the rights of the owner, because nobody else may write to the table. So each one first
-- asks whether the caller looks after the student. The app calls the functions of the same name in `public`.
--
-- CP002 is a code of our own, which the app turns into words: the student does not take the class any more.

create function private.save_grade(
  p_student_id uuid,
  p_course_id  uuid,
  p_changes    jsonb,    -- keys are column names of grades. Not there = not touched, and null = emptied
  p_save_id    uuid      -- one for each press of Save. Retry sends the same one
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_grade            constant numeric  := p_changes ->> 'grade';
  v_percent_complete constant smallint := p_changes ->> 'percent_complete';
  v_missing_work     constant smallint := p_changes ->> 'missing_work';
begin
  if not private.can_manage_student(p_student_id) then
    raise exception 'Only this student''s teacher or an admin can enter a grade.' using errcode = '42501';
  end if;

  -- Sent again because the answer got lost. It is saved already, and may have been corrected or deleted by
  -- someone else since.
  if not private.is_new_save(p_save_id) then
    return;
  end if;

  -- Locked, so that two people who save the same class of the same student take turns, and an admin cannot take
  -- the student out in the same moment.
  perform from public.course_students where student_id = p_student_id and course_id = p_course_id for update;
  if not found then
    raise exception 'This student does not take this school class any more.' using errcode = 'CP002';
  end if;

  if p_changes is null or p_changes = '{}' or p_changes - '{grade, percent_complete, missing_work}'::text[] <> '{}' then
    raise exception 'Only the grade, what is complete and the missing work can be saved.' using errcode = '22023';
  end if;

  -- Not as one "insert ... on conflict": that would refuse an emptied number, because it first looks at the
  -- changes alone, as if they were the whole grade.
  update public.grades set
    grade            = case when p_changes ? 'grade'            then v_grade            else grade            end,
    percent_complete = case when p_changes ? 'percent_complete' then v_percent_complete else percent_complete end,
    missing_work     = case when p_changes ? 'missing_work'     then v_missing_work     else missing_work     end,
    recorded_by      = auth.uid(),
    updated_at       = now()
  where student_id = p_student_id and course_id = p_course_id and day = private.school_today();
  if not found then
    insert into public.grades (student_id, course_id, grade, percent_complete, missing_work, recorded_by)
    values (p_student_id, p_course_id, v_grade, v_percent_complete, v_missing_work, auth.uid());
  end if;
end;
$$;

-- Today's only, named by its id, which stays the same through corrections. A grade that was entered after the
-- deletion has another one, and is never touched.
create function private.delete_grade(p_student_id uuid, p_grade_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_manage_student(p_student_id) then
    raise exception 'Only this student''s teacher or an admin can delete a grade.' using errcode = '42501';
  end if;
  delete from public.grades where id = p_grade_id and student_id = p_student_id and day = private.school_today();
  -- Nothing to delete is fine: it was deleted before. But a grade of an earlier day stays as it is.
  if not found and exists (select from public.grades where id = p_grade_id and student_id = p_student_id) then
    raise exception 'A grade of an earlier day stays as it is.' using errcode = '22023';
  end if;
end;
$$;

create function public.save_grade(p_student_id uuid, p_course_id uuid, p_changes jsonb, p_save_id uuid) returns void
language sql security invoker set search_path = '' as $$
  select private.save_grade(p_student_id, p_course_id, p_changes, p_save_id);
$$;

create function public.delete_grade(p_student_id uuid, p_grade_id uuid) returns void
language sql security invoker set search_path = '' as $$
  select private.delete_grade(p_student_id, p_grade_id);
$$;

-- Who is under 70 ----------------------------------------------------------------
-- The alert for admins: every student's last known grade in the school classes they take now, when it is under
-- the limit. Teachers and parents can read the grades of their own students, but get no answer here.

--
-- With the owner's rights, once it is known that an admin asks. Otherwise the database would ask the access rules
-- about each grade: 13 seconds for a large school with three years of grades, instead of a hundredth.

create function private.low_grades() returns table (student_id uuid, course_id uuid, course text, grade numeric, day date)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'Only an admin can ask who is under the limit.' using errcode = '42501';
  end if;
  return query
    select cs.student_id, cs.course_id, c.name, latest.grade, latest.day
    from public.course_students cs
    join public.students s on s.id = cs.student_id and (s.left_on is null or s.left_on > private.school_today())
    join public.courses c on c.id = cs.course_id
    cross join lateral (
      select g.grade, g.day from public.grades g
      where g.student_id = cs.student_id and g.course_id = cs.course_id and g.grade is not null
      order by g.day desc
      limit 1
    ) as latest
    where latest.grade < 70
    order by s.full_name, s.id, c.name;
end;
$$;

create function public.low_grades() returns table (student_id uuid, course_id uuid, course text, grade numeric, day date)
language sql stable security invoker set search_path = '' as $$
  select * from private.low_grades();
$$;

revoke execute on function
  private.save_grade(uuid, uuid, jsonb, uuid),
  private.delete_grade(uuid, uuid),
  public.save_grade(uuid, uuid, jsonb, uuid),
  public.delete_grade(uuid, uuid),
  private.low_grades(),
  public.low_grades()
from public, anon, authenticated;
grant execute on function
  private.save_grade(uuid, uuid, jsonb, uuid),
  private.delete_grade(uuid, uuid),
  public.save_grade(uuid, uuid, jsonb, uuid),
  public.delete_grade(uuid, uuid),
  private.low_grades(),
  public.low_grades()
to authenticated;
