-- Whoever is switched off is signed out on every phone: section 21 of docs/SPEC.md.
begin;
\ir helpers.psql
create extension if not exists pgtap with schema extensions;
select * from no_plan();

-- One session and one phone for everyone.
insert into auth.sessions (id, user_id) select gen_random_uuid(), id from auth.users where id in (select id from public.profiles);
insert into public.push_tokens (token, profile_id) select 'phone of ' || id, id from public.profiles;
create function pg_temp.is_in(name text) returns text language sql security definer as $$
  select (select count(*) from auth.sessions where user_id = pg_temp.id(name)) || ' signed in, '
      || (select count(*) from public.push_tokens where profile_id = pg_temp.id(name)) || ' on the list'
$$;

-- What goes on as it was
update public.staff set is_active = true, display_name = 'Another name', is_admin = false where profile_id in (pg_temp.id('teacher_b'), pg_temp.id('second_admin'));
delete from public.class_teachers where teacher_id = pg_temp.id('teacher_b');
delete from public.guardians where profile_id = pg_temp.id('teacher_a');
insert into public.guardians (profile_id, student_id) values (pg_temp.id('mother'), pg_temp.id('maryam'));
delete from public.guardians where profile_id = pg_temp.id('mother') and student_id = pg_temp.id('yusuf');
select is(pg_temp.is_in(name), '1 signed in, 1 on the list', what) from (values
  ('teacher_b', 'a teacher with another name and no class stays signed in'),
  ('second_admin', 'so does an admin who is a teacher only now'),
  ('teacher_a', 'and a teacher whose own child is unlinked'),
  ('mother', 'and a parent who still has another child here'),
  ('father', 'and the other parent of that child')
) as stays (name, what);

-- Who is signed out
update public.guardians set profile_id = pg_temp.id('teacher_a') where profile_id = pg_temp.id('father');
delete from public.guardians where profile_id in (pg_temp.id('mother'), pg_temp.id('other_parent'));
update public.staff set is_active = false where profile_id in (pg_temp.id('teacher_a'), pg_temp.id('teacher_b'));
delete from public.staff where profile_id = pg_temp.id('second_admin');
select is(pg_temp.is_in(name), '0 signed in, 0 on the list', what) from (values
  ('teacher_a', 'a teacher who is switched off is signed out, also as the parent that they are too'),
  ('teacher_b', 'and another in the same change'),
  ('second_admin', 'and someone who is taken off the staff'),
  ('other_parent', 'and a parent who is unlinked from the last child'),
  ('mother', 'and one who lost them one after the other'),
  ('father', 'and one whose link went to someone else')
) as goes (name, what);
select is(pg_temp.is_in('admin'), '1 signed in, 1 on the list', 'nobody else is');

-- Switched on again, they come in with a new code only. Also when a phone signed in while they were switched off.
insert into auth.sessions (id, user_id) values (gen_random_uuid(), pg_temp.id('teacher_b'));
update public.staff set is_active = true where profile_id = pg_temp.id('teacher_b');
select is(pg_temp.is_in('teacher_b'), '0 signed in, 0 on the list', 'switching someone on brings no phone back');
insert into auth.sessions (id, user_id) values (gen_random_uuid(), pg_temp.id('teacher_b'));
update public.staff set is_active = true where profile_id = pg_temp.id('teacher_b');
select is(pg_temp.is_in('teacher_b'), '1 signed in, 0 on the list', 'a new sign-in stays');


-- The first child, also when two are linked in one go. Not the next one, and not for someone who works here.
insert into auth.sessions (id, user_id) select gen_random_uuid(), pg_temp.id(name) from unnest('{mother,father,other_parent,second_admin}'::text[]) as name;
insert into public.push_tokens (token, profile_id) select 'new phone of ' || name, pg_temp.id(name) from unnest('{mother,father,other_parent,second_admin}'::text[]) as name;
insert into public.guardians (profile_id, student_id) values
  (pg_temp.id('mother'), pg_temp.id('yusuf')), (pg_temp.id('mother'), pg_temp.id('maryam')), (pg_temp.id('father'), pg_temp.id('yusuf')), (pg_temp.id('admin'), pg_temp.id('yusuf'));
insert into public.staff (profile_id, display_name) values (pg_temp.id('second_admin'), 'Back again');
update public.guardians set profile_id = pg_temp.id('other_parent') where profile_id = pg_temp.id('father');
select is(pg_temp.is_in(name), '0 signed in, 0 on the list', what) from (values
  ('mother', 'a parent who gets two children in one go signs in anew'),
  ('father', 'so does one who gets a child and loses it again'),
  ('other_parent', 'and one who gets the link of someone else'),
  ('second_admin', 'and someone who is put on the staff again')
) as goes (name, what);
select is(pg_temp.is_in('admin'), '1 signed in, 1 on the list', 'someone who works here stays when a child is linked');
insert into auth.sessions (id, user_id) values (gen_random_uuid(), pg_temp.id('mother'));
insert into public.guardians (profile_id, student_id) values (pg_temp.id('mother'), pg_temp.id('dawud'));
insert into public.guardians (profile_id, student_id) values (pg_temp.id('mother'), pg_temp.id('dawud')) on conflict do nothing;
select is(pg_temp.is_in('mother'), '1 signed in, 0 on the list', 'a parent stays when one more child is linked');

select * from finish();
rollback;
