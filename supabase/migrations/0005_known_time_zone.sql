-- The school's time zone has to be one that exists. Every screen that shows a day works it out in that
-- zone, so with an unknown one nobody could open the app, and no admin could put it right in the app.

create function private.known_time_zone() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- The names with a place in them, such as America/New_York. The database knows a few more, such as
  -- "Factory" and "posix/America/New_York", but phones and browsers do not.
  if new.time_zone !~ '^(?!posix/|right/).+/.+' or not exists (select from pg_catalog.pg_timezone_names where name = new.time_zone) then
    raise exception 'There is no time zone with this name.' using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke execute on function private.known_time_zone() from public;

create trigger known_time_zone
before insert or update of time_zone on public.school_settings
for each row execute function private.known_time_zone();
