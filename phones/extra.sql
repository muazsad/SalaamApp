-- Scratch only. What is hard to fit: long names, long notes, and people and classes with nothing yet.
update auth.users set encrypted_password = extensions.crypt('made-up-for-tests', extensions.gen_salt('bf', 4)) where email is not null;
update public.students set schedule_id = null where id <> '00000000-0000-4000-8000-000000000318';
update public.students set full_name = 'Abdurrahman Muhammad Example' where full_name = 'Yusuf Example';
update public.students set full_name = 'Khadija-Noor Abdulrahman Example' where full_name = 'Safiya Example';
update public.students set full_name = 'Muhammad Zakariyya Al-Example' where full_name = 'Hafsa Example';
update public.profiles set full_name = 'Fatimatuzzahra Abdulrahman Example' where email = 'parent01@example.com';
update public.staff set display_name = 'Ustadha Maryam Abdulrahman' where profile_id = '00000000-0000-4000-8000-000000000003';
update public.classes set name = 'Hifz Intensive, Mornings' where name = 'Class 2';
update public.courses set name = 'Social Studies and Geography' where name = 'Social Studies';
-- Today in Class 2: everyone is marked, two are away and one came late.
insert into public.attendance (student_id, day, status, marked_by, arrived_at)
select id, private.school_today(),
       (case right(id::text, 2) when '13' then 'absent' when '14' then 'excused' when '15' then 'late' else 'present' end)::public.attendance_status,
       '00000000-0000-4000-8000-000000000003', case right(id::text, 2) when '15' then '08:25'::time end
from public.students where class_id = '00000000-0000-4000-8000-000000000202'
on conflict do nothing;
-- Today Idris has a lesson already, so that there are finished parts, and Musa has two grades.
insert into public.recitations (student_id, day, kind, slot, start_surah, start_ayah, end_surah, end_ayah, lines, result, note, recorded_by)
values ('00000000-0000-4000-8000-000000000311', private.school_today(), 'sabaq', 1, 2, 76, 2, 78, 6, 'mistakes', 'Please practise the last ayah slowly.', '00000000-0000-4000-8000-000000000003');
insert into public.grades (student_id, course_id, day, grade, percent_complete, missing_work, recorded_by)
select '00000000-0000-4000-8000-000000000311', id, private.school_today(), 100, 48, 3, '00000000-0000-4000-8000-000000000003' from public.courses where name = 'English';
-- A class without students, a teacher without a class, a student without anything, and a login without a view.
create temporary table more_people (id uuid, full_name text, email text);
insert into more_people values
  ('00000000-0000-4000-8000-000000000901', 'Idle Example', 'idle@example.com'),
  ('00000000-0000-4000-8000-000000000902', 'Newcomer Example', 'newcomer@example.com'),
  ('00000000-0000-4000-8000-000000000903', 'Start Example', 'start@example.com'),
  ('00000000-0000-4000-8000-000000000904', 'Nobody Example', 'nobody@example.com');
insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new, encrypted_password)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, now(), '{"provider": "email", "providers": ["email"]}', '{}', now(), now(), '', '', '', '',
  extensions.crypt('made-up-for-tests', extensions.gen_salt('bf', 4)) from more_people;
insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
select id::text, id, jsonb_build_object('sub', id, 'email', email, 'email_verified', true), 'email', now(), now() from more_people;
insert into public.profiles (id, full_name, email) select id, full_name, email from more_people;
insert into public.classes (id, name) values ('00000000-0000-4000-8000-000000000203', 'Class 3');
insert into public.staff (profile_id, display_name, is_admin) values
  ('00000000-0000-4000-8000-000000000901', 'Ustadh Idle', false), ('00000000-0000-4000-8000-000000000902', 'Ustadh New', false);
insert into public.class_teachers (class_id, teacher_id) values ('00000000-0000-4000-8000-000000000203', '00000000-0000-4000-8000-000000000902');
insert into public.students (id, full_name, class_id) values ('00000000-0000-4000-8000-000000000399', 'Amal Example', '00000000-0000-4000-8000-000000000201');
insert into public.guardians (profile_id, student_id) values ('00000000-0000-4000-8000-000000000903', '00000000-0000-4000-8000-000000000399');

-- Every state of the texts.
update private.texting set is_on = true, contact = 'office@example.com';
insert into public.text_wordings (version, words) values ('January 2027, with the day', 'Yes, text me. I agree to receive recurring automated text messages from Made-up Quran School at the mobile number below about my child''s daily Quran lesson record and absences. Message frequency varies: up to one daily record per child each school day, plus absence messages. Message and data rates may apply. Reply HELP for help or STOP to stop at any time. STOP ends all of these texts, including absence messages. I do not have to agree to texts to enroll my child.');
select * from public.text_reply('+14135550102', 'stop');
insert into public.texts (agreement_id, kind, sent_at, sid, last_error) values ('00000000-0000-4000-8000-000000000903', 'confirmation', now(), 'SM1', 'twilio_30003');
insert into public.text_agreements (id, profile_id, phone, agreed_on, how, wording, confirmed_at) values ('00000000-0000-4000-8000-000000000905', '00000000-0000-4000-8000-000000000105', '+14135550105', '2026-12-01', 'later_form', 'Made-up 1', now());
update public.profiles set phone = '+14135550155' where right(id::text, 3) = '105';
update public.profiles set phone = null where right(id::text, 3) = '106';
update public.profiles set phone = '+442079460123' where right(id::text, 3) = '107';
