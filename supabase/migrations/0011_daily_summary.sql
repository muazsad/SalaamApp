-- The admin's daily summary (section 16 of docs/SPEC.md): what teachers still have to enter today.

-- A day of the week on which the school is open, and that is not in a break.
create function private.is_school_day(p_day date) returns boolean
language sql stable security definer set search_path = '' as $$
  select extract(isodow from p_day)::smallint = any ((select school_days from public.school_settings)::smallint[])
     and not exists (select from public.school_breaks where p_day between starts_on and ends_on);
$$;
revoke execute on function private.is_school_day(date) from public;

-- One row for each class that has students, also when it is done. None on a day without school, because then
-- nobody has anything to enter.
--
-- With the owner's rights, once it is known that an admin asks, like early_warnings.

create function private.class_progress()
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
           count(*) filter (where a.status is null)::integer,
           coalesce(array_agg(s.full_name order by s.full_name, s.id) filter (
             where (a.status is null or a.status in ('present', 'late'))
               and exists (select from public.student_setup su where su.student_id = s.id)
               and not exists (select from public.recitations r where r.student_id = s.id and r.day = today)
           ), '{}')
    from public.classes c
    join public.students s on s.class_id = c.id and (s.left_on is null or s.left_on > today)
    left join public.attendance a on a.student_id = s.id and a.day = today
    group by c.id, c.name
    order by c.name;
end;
$$;

create function public.class_progress()
returns table (class_id uuid, class text, teachers text[], no_attendance integer, no_lesson text[])
language sql stable security invoker set search_path = '' as $$
  select * from private.class_progress();
$$;

revoke execute on function private.class_progress(), public.class_progress() from public, anon, authenticated;
grant  execute on function private.class_progress(), public.class_progress() to authenticated;
