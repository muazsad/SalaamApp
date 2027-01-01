-- Section 8, rule 4: every table has row level security, and nothing is open unless it was opened
-- on purpose. Section 10: "Someone signed out can read nothing."
begin;
\ir helpers.psql
select plan(40);

select is_empty($$
  select c.relname from pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relrowsecurity
$$, 'every table has row level security');

select is_empty($$
  select c.relname from pg_class c
  where c.relnamespace in ('public'::regnamespace, 'private'::regnamespace)
    and c.relkind in ('r', 'p', 'v', 'm', 'f')
    and has_table_privilege('anon', c.oid, 'select, insert, update, delete, truncate')
$$, 'signed out: no table or view is open');

select is_empty($$
  select p.oid::regprocedure::text from pg_proc p
  where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace)
    and has_function_privilege('anon', p.oid, 'execute') and p.proname <> 'check_session'
$$, 'signed out: no function can be called, but the one that the API runs before each request');

select results_eq($$
  select p.oid::regprocedure::text collate "C" from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and has_function_privilege('authenticated', p.oid, 'execute')
  order by 1
$$, $$ values
  ('check_session()' collate "C"),
  ('class_progress()'),
  ('confirm_again(uuid)'),
  ('decide_absence(uuid,report_status,report_status)'),
  ('delete_grade(uuid,uuid)'),
  ('delete_recitation(uuid,uuid,jsonb)'),
  ('early_warnings()'),
  ('end_text_agreement(uuid)'),
  ('juz_heard(uuid,date,uuid)'),
  ('low_grades()'),
  ('my_announcements()'),
  ('read_announcement(uuid)'),
  ('record_text_agreement(uuid,uuid,text,date,text,text)'),
  ('register_push_token(text)'),
  ('remove_push_token(text)'),
  ('report_absence(uuid,uuid,date,date,text)'),
  ('save_grade(uuid,uuid,jsonb,uuid)'),
  ('save_recitation(uuid,date,recitation_kind,smallint,jsonb,smallint,recitation_result,text,jsonb,uuid)'),
  ('server_time()'),
  ('take_back_absence(uuid)'),
  ('text_status(uuid)'),
  ('who_comes(uuid,date)')
$$, 'signed in: only these functions can be called from the app');

select results_eq($$
  select c.relname::text collate "C" from pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
    and has_table_privilege('authenticated', c.oid, 'insert, update, delete, truncate')
  order by 1
$$, $$ values
  ('announcements' collate "C"), ('attendance'), ('class_teachers'), ('classes'), ('course_students'), ('courses'), ('finished_juz'), ('guardians'),
  ('next_portions'), ('recitation_mistakes'), ('recitations'), ('schedules'), ('school_breaks'),
  ('school_settings'), ('staff'), ('student_setup'), ('students')
$$, 'signed in: profiles, messages, push_tokens, push_tickets, grades and absence_reports can never be written from the app');

select ok(not has_table_privilege('authenticated', 'public.push_tickets', 'select'),
  'signed in: push_tickets cannot even be read');

-- Signed out, one table at a time ---------------------------------------------
select pg_temp.sign_out();

select throws_ok('select * from public.' || t, '42501', null, 'signed out: cannot read ' || t)
from unnest(array[
  'profiles', 'staff', 'classes', 'class_teachers', 'students', 'guardians', 'student_setup',
  'finished_juz', 'attendance', 'recitations', 'recitation_mistakes', 'next_portions',
  'push_tokens', 'messages', 'push_tickets', 'school_settings', 'courses', 'course_students', 'grades'
]) as t;

select throws_ok($$ select pg_temp.save_sabaq('yusuf', 0) $$, '42501', null,
  'signed out: cannot save a recitation');
select throws_ok($$ select public.delete_recitation(pg_temp.id('yusuf'), pg_temp.id('a lesson')) $$, '42501', null,
  'signed out: cannot delete a recitation');
select throws_ok($$ select * from public.juz_heard(pg_temp.id('class_a'), current_date) $$, '42501', null,
  'signed out: cannot ask when a juz was heard');
select throws_ok($$ select public.register_push_token('token') $$, '42501', null,
  'signed out: cannot register a phone');
select throws_ok($$ select public.remove_push_token('token') $$, '42501', null,
  'signed out: cannot take a phone off the list');
select throws_ok($$ select public.claim_due_messages() $$, '42501', null,
  'signed out: cannot take messages from the queue');

-- A login that belongs to nobody at the school sees no person and no record ----
select pg_temp.be_owner();
select pg_temp.add_person('stranger');
select pg_temp.sign_in('stranger');
select is((select count(*) from public.students), 0::bigint, 'a login with no role sees no students');
select is((select count(*) from public.recitations), 0::bigint, 'a login with no role sees no recitations');
select is((select count(*) from public.attendance), 0::bigint, 'a login with no role sees no attendance');
select is((select count(*) from public.classes), 0::bigint, 'a login with no role sees no classes');
select is((select count(*) from public.staff), 0::bigint, 'a login with no role sees nobody of the staff');
select is((select count(*) from public.school_settings), 0::bigint, 'a login with no role sees no school');
select is((select count(*) from public.schedules), 0::bigint, 'a login with no role sees no schedules');
select is((select count(*) from public.school_breaks), 0::bigint, 'a login with no role sees no breaks');
select is((select array_agg(id) from public.profiles), array[pg_temp.id('stranger')],
  'a login with no role sees only its own profile');

select * from finish();
rollback;
