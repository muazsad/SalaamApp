-- When a late student arrived (section 17 of docs/SPEC.md).

alter table public.attendance add column arrived_at time;  -- null when nobody entered it

-- As in 0008, and a time belongs to Late only: whoever is marked something else loses it. A page that was opened
-- before this column existed does not send a time, and leaves the one that is there. Whoever changes the time is
-- the one who marked the student.
--
-- A time that has not come yet, by the school's clock, is a slip of the finger. A minute is left for clocks that
-- differ a little.
create or replace function private.sign_attendance() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status <> 'late' then
    new.arrived_at := null;
  end if;
  if auth.uid() is null then
    return new;
  end if;
  if new.day + new.arrived_at > (select now() at time zone s.time_zone from public.school_settings s) + interval '1 minute' then
    raise exception 'Nobody has arrived at a time that has not come yet.' using errcode = '22023';
  end if;
  if tg_op = 'UPDATE' and (new.student_id, new.day) is distinct from (old.student_id, old.day) then
    raise exception 'Attendance stays with its student and its day.' using errcode = '22023';
  end if;
  if tg_op = 'UPDATE' and new.status = old.status and new.arrived_at is not distinct from old.arrived_at then
    new.marked_by := old.marked_by;
    new.marked_at := old.marked_at;
  else
    new.marked_by := auth.uid();
    new.marked_at := now();
  end if;
  return new;
end;
$$;

alter table public.attendance add constraint only_late_has_a_time check (status = 'late' or arrived_at is null);
