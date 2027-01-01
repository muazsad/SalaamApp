-- Section 21 of docs/SPEC.md as a list: every table, rule, function and job, and who may use it. Whoever adds one has
-- to write it down here and there, and to say in `npm run access:test` who gets what from it. What the rules let
-- someone do is tested in the other files, and there.
begin;
select plan(26);

-- 01_access.sql says that nothing is open to a visitor. This is about everyone who is signed in.
select set_eq($$
  select c.oid::regclass::text, coalesce((
    select string_agg(p, ', ' order by p) from unnest('{select,insert,update,delete,truncate,references,trigger,maintain}'::text[]) as p
    where has_table_privilege('authenticated', c.oid, p)
  ), '')
  from pg_class c where c.relnamespace in ('public'::regnamespace, 'private'::regnamespace) and c.relkind in ('r', 'p', 'v', 'm', 'f')
$$, $$ values
  ('private.clean_up', ''),
  ('private.saves', ''),
  ('private.texting', ''),
  ('absence_reports', 'select'),
  ('announcement_reads', ''),
  ('announcements', 'delete, select'),
  ('attendance', 'insert, select, update'),
  ('class_teachers', 'delete, insert, select, update'),
  ('classes', 'delete, insert, select, update'),
  ('course_students', 'delete, insert, select'),
  ('courses', 'insert, select, update'),
  ('earlier_days', ''),
  ('finished_juz', 'delete, insert, select, update'),
  ('grades', 'select'),
  ('guardians', 'delete, insert, select, update'),
  ('messages', 'select'),
  ('next_portions', 'delete, insert, select, update'),
  ('profiles', 'select'),
  ('push_tickets', ''),
  ('push_tokens', ''),
  ('recitation_mistakes', 'delete, insert, select, update'),
  ('recitations', 'delete, insert, select, update'),
  ('schedules', 'delete, insert, select, update'),
  ('school_breaks', 'delete, insert, select, update'),
  ('school_settings', 'select, update'),
  ('staff', 'delete, insert, select, update'),
  ('student_setup', 'delete, insert, select, update'),
  ('students', 'delete, insert, select, update'),
  ('text_agreements', ''),
  ('text_stops', ''),
  ('text_wordings', 'select'),
  ('texts', ''),
  ('times_away', '')
$$, 'every table, and what someone who is signed in may try there');

select set_eq($$
  select attrelid::regclass || '.' || attname, attacl::text from pg_attribute
  where attacl is not null and attrelid in (select oid from pg_class where relnamespace in ('public'::regnamespace, 'private'::regnamespace))
$$, $$ values
  ('push_tokens.profile_id', '{authenticated=r/postgres}'),
  ('announcements.id', '{authenticated=a/postgres}'),
  ('announcements.text', '{authenticated=aw/postgres}'),
  ('announcements.class_ids', '{authenticated=aw/postgres}')
$$, 'every column that is open by itself (a is add, r is read, w is change)');

select is_empty($$
  select c.oid::regclass from pg_class c
  where c.relnamespace in ('public'::regnamespace, 'private'::regnamespace) and c.relkind in ('r', 'p') and not c.relrowsecurity
$$, 'every table has row level security');
select is_empty($$
  select c.oid::regclass from pg_class c
  where c.relnamespace in ('public'::regnamespace, 'private'::regnamespace) and c.relkind = 'S'
    and (has_sequence_privilege('anon', c.oid, 'select, usage, update') or has_sequence_privilege('authenticated', c.oid, 'select, usage, update'))
$$, 'no sequence is open');

select set_eq($$ select tablename::text, policyname::text, cmd from pg_policies where schemaname in ('public', 'private') $$, $$ values
  ('absence_reports', 'teachers and parents read', 'SELECT'),
  ('announcements', 'only admins', 'ALL'),
  ('attendance', 'teachers and parents read', 'SELECT'),
  ('attendance', 'teachers write', 'ALL'),
  ('class_teachers', 'admins write', 'ALL'),
  ('class_teachers', 'staff read', 'SELECT'),
  ('classes', 'admins write', 'ALL'),
  ('classes', 'staff read', 'SELECT'),
  ('course_students', 'admins write', 'ALL'),
  ('course_students', 'teachers and parents read', 'SELECT'),
  ('courses', 'admins write', 'ALL'),
  ('courses', 'staff and parents read', 'SELECT'),
  ('finished_juz', 'teachers and parents read', 'SELECT'),
  ('finished_juz', 'teachers write', 'ALL'),
  ('grades', 'teachers and parents read', 'SELECT'),
  ('guardians', 'admins write', 'ALL'),
  ('guardians', 'own links, or admin', 'SELECT'),
  ('messages', 'teachers check alerts went out', 'SELECT'),
  ('next_portions', 'teachers and parents read', 'SELECT'),
  ('next_portions', 'teachers write', 'ALL'),
  ('profiles', 'own profile, or admin', 'SELECT'),
  ('push_tokens', 'own phones, or admin', 'SELECT'),
  ('recitation_mistakes', 'teachers only', 'ALL'),
  ('recitations', 'teachers and parents read', 'SELECT'),
  ('recitations', 'teachers write', 'ALL'),
  ('schedules', 'admins write', 'ALL'),
  ('schedules', 'everyone reads', 'SELECT'),
  ('school_breaks', 'admins write', 'ALL'),
  ('school_breaks', 'everyone reads', 'SELECT'),
  ('school_settings', 'admins update', 'UPDATE'),
  ('school_settings', 'everyone reads', 'SELECT'),
  ('staff', 'admins write', 'ALL'),
  ('staff', 'everyone reads staff names', 'SELECT'),
  ('student_setup', 'teachers and parents read', 'SELECT'),
  ('student_setup', 'teachers write', 'ALL'),
  ('students', 'admins write', 'ALL'),
  ('students', 'teachers and parents read', 'SELECT'),
  ('text_wordings', 'only admins', 'SELECT')
$$, 'every access rule');
select is_empty($$ select tablename from pg_policies where schemaname in ('public', 'private') and (roles <> '{authenticated}' or qual = 'true' or with_check = 'true') $$,
  'no rule is for a visitor, and none lets in everyone');

-- "owner" means that it runs with the rights of the owner, whom no access rule holds back. So it has to ask who is
-- calling by itself.
select set_eq($$
  select p.oid::regprocedure::text, coalesce((
    select string_agg(r, ', ' order by r) from unnest('{anon,authenticated,service_role}'::text[]) as r where has_function_privilege(r, p.oid, 'execute')
  ), ''), case when p.prosecdef then 'owner' else 'caller' end
  from pg_proc p where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace)
$$, $$ values
  ('announcements_to_send(bigint[])', 'service_role', 'caller'),
  ('check_session()', 'anon, authenticated, service_role', 'owner'),
  ('claim_due_messages(integer)', 'service_role', 'caller'),
  ('claim_due_texts(integer,timestamp with time zone)', 'service_role', 'owner'),
  ('class_progress()', 'authenticated, service_role', 'caller'),
  ('clean_up_is_late()', 'service_role', 'owner'),
  ('decide_absence(uuid,report_status,report_status)', 'authenticated, service_role', 'caller'),
  ('delete_grade(uuid,uuid)', 'authenticated, service_role', 'caller'),
  ('delete_recitation(uuid,uuid,jsonb)', 'authenticated, service_role', 'caller'),
  ('early_warnings()', 'authenticated, service_role', 'caller'),
  ('confirm_again(uuid)', 'authenticated', 'caller'),
  ('end_text_agreement(uuid)', 'authenticated', 'caller'),
  ('hand_over_to_texts(bigint[])', 'service_role', 'owner'),
  ('juz_heard(uuid,date,uuid)', 'authenticated, service_role', 'caller'),
  ('low_grades()', 'authenticated, service_role', 'caller'),
  ('my_announcements()', 'authenticated, service_role', 'caller'),
  ('private.belongs()', 'authenticated, service_role', 'owner'),
  ('private.can_manage_recitation(uuid)', 'authenticated, service_role', 'owner'),
  ('private.can_manage_student(uuid)', 'authenticated, service_role', 'owner'),
  ('private.can_view_course(uuid)', 'authenticated, service_role', 'owner'),
  ('private.can_view_student(uuid)', 'authenticated, service_role', 'owner'),
  ('private.own_children()', 'authenticated, service_role', 'owner'),
  ('private.taught_students()', 'authenticated, service_role', 'owner'),
  ('private.class_progress()', 'authenticated', 'owner'),
  ('private.days_of(uuid,date[])', '', 'caller'),
  ('private.decide_absence(uuid,report_status,report_status)', 'authenticated', 'owner'),
  ('private.delete_grade(uuid,uuid)', 'authenticated', 'owner'),
  ('private.early_warnings()', 'authenticated', 'owner'),
  ('private.end_agreement_of_old_number()', '', 'owner'),
  ('private.confirm_again(uuid)', 'authenticated', 'owner'),
  ('private.end_text_agreement(uuid)', 'authenticated', 'owner'),
  ('private.gave_up(texts)', '', 'caller'),
  ('private.forget_old_messages(timestamp with time zone,integer)', '', 'owner'),
  ('private.forget_old_sign_ins()', '', 'owner'),
  ('private.is_admin()', 'authenticated, service_role', 'owner'),
  ('private.is_new_save(uuid)', 'authenticated', 'owner'),
  ('private.is_news_for(uuid,uuid[],date)', 'service_role', 'owner'),
  ('private.is_parent_of(uuid)', '', 'owner'),
  ('private.is_school_day(date)', '', 'owner'),
  ('private.is_staff()', 'authenticated, service_role', 'owner'),
  ('private.keep_an_admin()', '', 'owner'),
  ('private.keep_login()', '', 'owner'),
  ('private.known_time_zone()', '', 'caller'),
  ('private.low_grades()', 'authenticated', 'owner'),
  ('private.my_announcements()', 'authenticated', 'owner'),
  ('private.no_own_password()', '', 'owner'),
  ('private.not_in_the_future()', '', 'caller'),
  ('private.note_change()', '', 'caller'),
  ('private.part_from_text()', '', 'owner'),
  ('private.put_texts_aside()', '', 'owner'),
  ('private.queue_absence_alert()', '', 'owner'),
  ('private.queue_announcement_notices()', '', 'owner'),
  ('private.queue_report_notices()', '', 'owner'),
  ('private.read_announcement(uuid)', 'authenticated', 'owner'),
  ('private.record_text_agreement(uuid,uuid,text,date,text,text)', 'authenticated', 'owner'),
  ('private.register_push_token(text)', 'authenticated, service_role', 'owner'),
  ('private.remember_earlier_days()', '', 'owner'),
  ('private.remember_time_away()', '', 'owner'),
  ('private.remove_push_token(text)', 'authenticated', 'owner'),
  ('private.report_absence(uuid,uuid,date,date,text)', 'authenticated', 'owner'),
  ('private.save_grade(uuid,uuid,jsonb,uuid)', 'authenticated', 'owner'),
  ('private.school_today()', 'authenticated, service_role', 'owner'),
  ('private.sign_attendance()', '', 'caller'),
  ('private.sign_lesson()', '', 'caller'),
  ('private.sign_out(uuid)', '', 'owner'),
  ('private.sign_out_first_linked()', '', 'owner'),
  ('private.sign_out_link_moved()', '', 'owner'),
  ('private.sign_out_staff()', '', 'owner'),
  ('private.sign_out_unlinked()', '', 'owner'),
  ('private.stop_texts(text)', '', 'owner'),
  ('private.take_back_absence(uuid)', 'authenticated', 'owner'),
  ('private.text_is_true(texts,timestamp with time zone)', '', 'owner'),
  ('private.text_status(uuid)', 'authenticated', 'owner'),
  ('private.texting_is_on()', '', 'owner'),
  ('private.who_comes(uuid,date,date,time without time zone)', 'authenticated', 'caller'),
  ('read_announcement(uuid)', 'authenticated, service_role', 'caller'),
  ('record_text_agreement(uuid,uuid,text,date,text,text)', 'authenticated', 'caller'),
  ('register_push_token(text)', 'authenticated, service_role', 'caller'),
  ('remove_push_token(text)', 'authenticated', 'caller'),
  ('report_absence(uuid,uuid,date,date,text)', 'authenticated, service_role', 'caller'),
  ('save_grade(uuid,uuid,jsonb,uuid)', 'authenticated, service_role', 'caller'),
  ('save_recitation(uuid,date,recitation_kind,smallint,jsonb,smallint,recitation_result,text,jsonb,uuid)', 'authenticated, service_role', 'caller'),
  ('server_time()', 'authenticated, service_role', 'caller'),
  ('take_back_absence(uuid)', 'authenticated, service_role', 'caller'),
  ('text_accepted(bigint,text)', 'service_role', 'owner'),
  ('text_outcome(bigint,text,boolean,text)', 'service_role', 'owner'),
  ('text_refused(bigint,text,boolean)', 'service_role', 'owner'),
  ('text_reply(text,text)', 'service_role', 'owner'),
  ('text_status(uuid)', 'authenticated', 'caller'),
  ('who_comes(uuid,date)', 'authenticated, service_role', 'caller')
$$, 'every function, who may call it, and with whose rights it runs');
select is_empty($$
  select p.oid::regprocedure from pg_proc p
  where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace) and coalesce(array_position(p.proconfig, 'search_path=""'), 0) = 0
$$, 'every function names the schema of what it uses, so nobody can put something else in its place');

-- Around it ------------------------------------------------------------------------------------------
select is_empty($$ select tablename from pg_publication_tables where schemaname in ('public', 'private') $$, 'nothing is sent out live');
select is_empty($$
  select (xpath('/row/id/text()', x))[1] from unnest(xpath('//row', case when to_regclass('storage.buckets') is not null
    then query_to_xml('select id from storage.buckets', false, false, '') else '<none/>'::xml end)) as x
$$, 'there is no place for files');
select set_eq($$ select tgrelid::regclass::text, tgname::text from pg_trigger where not tgisinternal and tgrelid in ('auth.users'::regclass, 'auth.sessions'::regclass) and tgname !~ '^guard_' $$,
  $$ values ('auth.users', 'keep_login'), ('auth.users', 'no_own_password') $$, 'what watches over the logins');
select ok((select rolconfig @> '{pgrst.db_pre_request=public.check_session, log_min_messages=fatal}' from pg_roles where rolname = 'authenticator'),
  'the API looks the session up before each request, and writes nothing about one in the log');

-- What is added later is closed ---------------------------------------------------------------------------
create table public.added_later (id bigint generated always as identity);
create function public.added_later() returns integer language sql as 'select 1';
create function private.added_later() returns integer language sql as 'select 1';
select is_empty($$
  select r, p from unnest('{anon,authenticated}'::text[]) as r, unnest('{select,insert,update,delete,truncate,references,trigger,maintain}'::text[]) as p
  where has_table_privilege(r, 'public.added_later', p)
$$, 'a new table is closed');
select ok(not has_sequence_privilege(r, 'public.added_later_id_seq', 'select, usage, update'), 'so is its sequence for ' || r) from unnest('{anon,authenticated}'::text[]) as r;
select ok(not has_function_privilege(r, 'public.added_later()', 'execute') and not has_function_privilege(r, 'private.added_later()', 'execute'), 'and a new function for ' || r)
from unnest('{anon,authenticated}'::text[]) as r;

-- The session -------------------------------------------------------------------------------------------
insert into auth.users (id, email) values ('bbbbbbbb-0000-4000-8000-000000000001', 'here@test.example');
insert into auth.sessions (id, user_id, not_after) values
  ('bbbbbbbb-0000-4000-8000-00000000000a', 'bbbbbbbb-0000-4000-8000-000000000001', null),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'bbbbbbbb-0000-4000-8000-000000000001', now() - interval '1 second');
create function pg_temp.asks_with(claims text) returns text language plpgsql as $$
begin
  perform set_config('request.jwt.claims', claims, true);
  perform public.check_session();
  return coalesce(auth.uid()::text, 'nobody');
exception when others then
  return sqlstate;
end $$;
select is(pg_temp.asks_with(claims), answer, what) from (values
  ('{"role": "authenticated", "sub": "bbbbbbbb-0000-4000-8000-000000000001", "session_id": "bbbbbbbb-0000-4000-8000-00000000000a"}', 'bbbbbbbb-0000-4000-8000-000000000001', 'an open session is let through'),
  ('{"role": "authenticated", "sub": "bbbbbbbb-0000-4000-8000-000000000001", "session_id": "bbbbbbbb-0000-4000-8000-00000000000c"}', 'PT401', 'one that is gone is refused'),
  ('{"role": "authenticated", "sub": "bbbbbbbb-0000-4000-8000-000000000001", "session_id": "bbbbbbbb-0000-4000-8000-00000000000b"}', 'PT401', 'so is one that has run out'),
  ('{"role": "authenticated", "sub": "bbbbbbbb-0000-4000-8000-000000000001"}', 'PT401', 'and a pass that names none'),
  ('{"role": "authenticated", "sub": "00000000-0000-4000-8000-000000000001", "session_id": "bbbbbbbb-0000-4000-8000-00000000000c"}', 'PT401', 'nobody uses the session of someone else'),
  ('{"role": "authenticated", "sub": "bbbbbbbb-0000-4000-8000-000000000009", "session_id": "bbbbbbbb-0000-4000-8000-00000000000a"}', 'nobody', 'when the login is gone, the request is nobody''s'),
  ('{"role": "anon"}', 'nobody', 'a visitor is nobody anyway'),
  ('{"role": "service_role"}', 'nobody', 'the server''s own key has no session'),
  ('', 'nobody', 'and neither has a request without a pass')
) as asked (claims, answer, what);

select * from finish();
rollback;
