-- Which day it is, is decided here and never by a phone. A phone whose date is wrong used to save the
-- attendance on the wrong day: nobody was told of today's absences, and an absence saved for tomorrow
-- kept tomorrow's alert from going out as well.

-- The app asks for this, and counts its days from the answer.
create function public.server_time() returns timestamptz
language sql stable set search_path = '' as $$
  select now();
$$;
revoke execute on function public.server_time() from public, anon, authenticated;
grant execute on function public.server_time() to authenticated;

-- Nothing can be recorded for a day that has not come yet, however it is sent. `save_recitation` says so
-- too. Attendance and a lesson that is written without it had no such rule. It is about what people send:
-- the server itself writes no lessons, except in the checks that move the clock.
create function private.not_in_the_future() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and new.day > private.school_today() then
    raise exception 'Nothing can be recorded for a day to come.' using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke execute on function private.not_in_the_future() from public;

create trigger not_in_the_future
before insert or update of day on public.attendance
for each row execute function private.not_in_the_future();

create trigger not_in_the_future
before insert or update of day on public.recitations
for each row execute function private.not_in_the_future();
