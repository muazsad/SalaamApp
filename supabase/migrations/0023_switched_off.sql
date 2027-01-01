-- Whoever is switched off is signed out on every phone ("Switching someone off" in section 21 of docs/SPEC.md).
-- A phone that only sees nothing can wait, and is back when its owner is switched on again. Also when it was lost.

create function private.sign_out(p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- Two changes to one person at the same moment wait for each other, so that the second sees what the first did.
  perform from public.profiles where id = p_profile for update;
  delete from auth.sessions where user_id = p_profile;
  delete from public.push_tokens where profile_id = p_profile;
end;
$$;

create function private.sign_out_former_staff() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.sign_out(old.profile_id);
  return null;
end;
$$;

create trigger sign_out_switched_off after update of is_active on public.staff
for each row when (old.is_active and not new.is_active) execute function private.sign_out_former_staff();
create trigger sign_out_taken_off after delete on public.staff
for each row when (old.is_active) execute function private.sign_out_former_staff();

-- A parent who has another child here, or who works here, goes on using the app.
create function private.sign_out_former_parent() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform from public.profiles where id = old.profile_id for update;
  if not exists (select from public.guardians where profile_id = old.profile_id)
     and not exists (select from public.staff where profile_id = old.profile_id and is_active) then
    perform private.sign_out(old.profile_id);
  end if;
  return null;
end;
$$;

create trigger sign_out_unlinked after delete or update of profile_id on public.guardians
for each row execute function private.sign_out_former_parent();

revoke execute on function private.sign_out(uuid), private.sign_out_former_staff(), private.sign_out_former_parent() from public;

-- Those who were switched off before today.
select private.sign_out(profile_id) from public.staff where not is_active;
