-- The school always keeps an active admin (migration 0003).
begin;
\ir helpers.psql
select plan(13);

-- Only the admins of these tests count, not those of the made-up school.
update public.staff set is_admin = false
where is_admin and profile_id not in (pg_temp.id('admin'), pg_temp.id('second_admin'), pg_temp.id('former_admin'));

select pg_temp.sign_in('admin');
select lives_ok($$ update public.staff set is_admin = false where profile_id = pg_temp.id('second_admin') $$,
  'an admin can make another admin an ordinary teacher');
select throws_ok($$ update public.staff set is_admin = false where profile_id = pg_temp.id('admin') $$, 'CP001', null,
  'the last admin cannot stop being one');
select throws_ok($$ update public.staff set is_active = false where profile_id = pg_temp.id('admin') $$, 'CP001', null,
  'the last admin cannot be made inactive');
select throws_ok($$ delete from public.staff where profile_id = pg_temp.id('admin') $$, 'CP001', null,
  'the last admin cannot leave the staff');
select lives_ok($$ update public.staff set display_name = 'New name' where profile_id = pg_temp.id('admin') $$,
  'the last admin can change their display name');
select lives_ok($$ update public.staff set is_active = false where profile_id = pg_temp.id('teacher_b') $$,
  'a teacher can be made inactive');

select pg_temp.be_owner();
select throws_ok($$ delete from auth.users where id = pg_temp.id('admin') $$, 'CP001', null,
  'the login of the last admin cannot be deleted, not even by the server');
select is((select count(*) from public.profiles where id = pg_temp.id('admin')), 1::bigint, 'and nothing of it is lost');
select lives_ok($$ delete from auth.users where id = pg_temp.id('former_admin') $$,
  'an admin who is no longer active does not count, and can be deleted');

select pg_temp.sign_in('admin');
select lives_ok($$ update public.staff set is_admin = true where profile_id = pg_temp.id('second_admin') $$,
  'an admin can make someone else an admin');
select lives_ok($$ delete from public.staff where profile_id = pg_temp.id('admin') $$, 'and may then leave');

select pg_temp.be_owner();
select ok(not has_function_privilege('authenticated', 'private.keep_an_admin()', 'execute'),
  'the rule cannot be called by itself');
select ok(not has_function_privilege('service_role', 'private.keep_an_admin()', 'execute'),
  'not by the server either');

select * from finish();
rollback;
