-- Whoever is switched off is signed out on every phone ("Switching someone off" in section 21 of docs/SPEC.md).
-- A phone that only sees nothing can wait, and is back when its owner is switched on again. Also when it was lost.
-- Whoever is switched on again is signed out once more, because a lost phone may have signed in meanwhile.

create function private.sign_out(p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from auth.sessions where user_id = p_profile;
  delete from public.push_tokens where profile_id = p_profile;
end;
$$;

-- The staff --------------------------------------------------------------------------------------------
create function private.sign_out_staff() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.sign_out(case when tg_op = 'INSERT' then new.profile_id else old.profile_id end);
  return null;
end;
$$;

create trigger sign_out_switched after update of is_active on public.staff
for each row when (old.is_active is distinct from new.is_active) execute function private.sign_out_staff();
create trigger sign_out_taken_off after delete on public.staff
for each row when (old.is_active) execute function private.sign_out_staff();
create trigger sign_out_taken_on after insert on public.staff
for each row when (new.is_active) execute function private.sign_out_staff();

-- Parents ----------------------------------------------------------------------------------------------
-- When the last child goes, and when the first one comes. Whoever has another child here, or works here, goes on using
-- the app.
create function private.sign_out_unlinked() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Two changes to one person at the same moment wait for each other, so that the second sees what the first did.
  perform from public.profiles where id = old.profile_id for no key update;
  if not exists (select from public.guardians where profile_id = old.profile_id)
     and not exists (select from public.staff where profile_id = old.profile_id and is_active) then
    perform private.sign_out(old.profile_id);
  end if;
  return null;
end;
$$;

create trigger sign_out_unlinked after delete or update of profile_id on public.guardians
for each row execute function private.sign_out_unlinked();

-- Once for all that were linked in one go: each of two children would otherwise look like the one that was there already.
create function private.sign_out_first_linked() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.sign_out(parent) from (select distinct profile_id as parent from linked) as parents
  where not exists (select from public.staff where profile_id = parent and is_active)
    and not exists (
      select from public.guardians g
      where g.profile_id = parent and not exists (select from linked l where l.profile_id = g.profile_id and l.student_id = g.student_id)
    );
  return null;
end;
$$;

create trigger sign_out_first_linked after insert on public.guardians
referencing new table as linked for each statement execute function private.sign_out_first_linked();

-- A link that is given to someone else
create function private.sign_out_link_moved() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select from public.staff where profile_id = new.profile_id and is_active) then
    perform private.sign_out(new.profile_id);
  end if;
  return null;
end;
$$;

create trigger sign_out_link_moved after update of profile_id on public.guardians
for each row when (old.profile_id is distinct from new.profile_id) execute function private.sign_out_link_moved();

revoke execute on function private.sign_out(uuid), private.sign_out_staff(), private.sign_out_unlinked(), private.sign_out_first_linked(), private.sign_out_link_moved() from public;

-- Those who were switched off before today.
select private.sign_out(profile_id) from public.staff where not is_active;
