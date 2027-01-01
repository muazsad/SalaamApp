-- What the app sends always carries the name of the person who sent it, and is complete. The app did this
-- already. But whoever is signed in can also write to the database without the app, and then a teacher
-- could put a note under another teacher's name, or leave something behind that no screen can show.

-- Who recorded a lesson ----------------------------------------------------------
-- Parents read a note under the name of the teacher who recorded it. Whoever changes a lesson is the one
-- who recorded it from then on. `delete_recitation` only moves the time on the other lessons of the day,
-- so those keep their name. The server's own key has no user, and is left alone.

create function private.sign_lesson() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and to_jsonb(new) - '{recorded_by, updated_at}'::text[] = to_jsonb(old) - '{recorded_by, updated_at}'::text[] then
    new.recorded_by := old.recorded_by;
  else
    new.recorded_by := auth.uid();
  end if;
  -- The daily record waits until this is some minutes ago (section 5 of the spec). With a time of one's
  -- own it could be held back for ever.
  new.updated_at := now();
  return new;
end;
$$;
revoke execute on function private.sign_lesson() from public;

create trigger sign_lesson
before insert or update on public.recitations
for each row execute function private.sign_lesson();

-- Who took the attendance ----------------------------------------------------------
-- An absence belongs to one student and one day: its alert is made for that day, and only a new status
-- takes the alert back. Moved to another day, it would leave that alert waiting.

create function private.sign_attendance() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and (new.student_id, new.day) is distinct from (old.student_id, old.day) then
    raise exception 'Attendance stays with its student and its day.' using errcode = '22023';
  end if;
  if tg_op = 'UPDATE' and new.status = old.status then
    new.marked_by := old.marked_by;
    new.marked_at := old.marked_at;
  else
    new.marked_by := auth.uid();
    new.marked_at := now();
  end if;
  return new;
end;
$$;
revoke execute on function private.sign_attendance() from public;

create trigger sign_attendance
before insert or update on public.attendance
for each row execute function private.sign_attendance();

-- Attendance is corrected, never taken away. An absence that was deleted left its alert waiting, so
-- parents were still told.
revoke delete on public.attendance from authenticated;

-- Complete, and not too long ----------------------------------------------------------
-- A next portion without its first ayah, pages or quarters made the parent's screen fail. Very long texts
-- and empty names are loaded and shown on every phone. The limits are those of the app.

alter table public.next_portions add constraint portion_fits_kind check (coalesce(
  case kind
    when 'sabaq' then
      start_surah is not null and start_ayah is not null and (end_surah is null) = (end_ayah is null)
    when 'sabaq_para' then
      juz is not null and page_from is not null and (page_to is null or page_to >= page_from)
    else  -- dhor and juz_test
      juz is not null and cardinality(quarters) between 1 and 4
      and quarters <@ array[1, 2, 3, 4]::smallint[]
  end, false));

alter table public.staff add constraint display_name_length check (length(trim(display_name)) between 1 and 100);
alter table public.classes add constraint name_length check (length(trim(name)) between 1 and 100);
alter table public.student_setup add constraint print_name_length check (length(print_name) <= 100);
alter table public.school_settings
  add constraint school_name_length check (length(trim(school_name)) between 1 and 100),
  add constraint school_days_exist check (cardinality(school_days) <= 7 and school_days <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]);
