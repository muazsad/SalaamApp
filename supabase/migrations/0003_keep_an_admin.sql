-- The school must always have an active admin. Without one, nobody can add people or change anything
-- in the app any more. This stops the last admin from being removed, made inactive or made an
-- ordinary teacher, also when two admins remove each other at the same moment.

create function private.keep_an_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not (old.is_admin and old.is_active) then
    return null;
  end if;
  -- One at a time, so that the second of two admins leaving at once sees that the first is gone.
  perform pg_advisory_xact_lock(hashtext('controlpad: keep an admin'));
  if not exists (select from public.staff where is_admin and is_active) then
    raise exception 'The school needs at least one active admin.' using errcode = 'CP001';
  end if;
  return null;
end;
$$;
revoke execute on function private.keep_an_admin() from public;

create trigger keep_an_admin
after update of is_admin, is_active or delete on public.staff
for each row execute function private.keep_an_admin();
