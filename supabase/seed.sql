-- A made-up school, for the local database only: two classes, 20 students, three staff and their
-- parents. `npx supabase db reset` empties the local database and loads this again.
--
-- Nobody here is real. The email addresses end in example.com and the phone numbers are 555-01xx,
-- both of which are set aside so that they never reach anyone.
--
--   admin@example.com       admin
--   kareem@example.com      teaches Class 1, and is a parent of Idris in Class 2
--   maryam@example.com      teaches Class 2
--   parent01@example.com    a parent of two children, one in each class
--   parent02@example.com    the other parent of the first of them
--   parent03@example.com    a parent of two children in different classes
--   parent04@example.com    a parent of one child, and so on to parent17@example.com
--   (no email)              a parent who only gets texts, and cannot sign in

insert into public.school_settings (school_name, time_zone) values ('Made-up Quran School', 'America/New_York');

create temporary table seed_people (id uuid, full_name text, email text, phone text) on commit drop;
insert into seed_people values
  ('00000000-0000-4000-8000-000000000001', 'Salma Example',   'admin@example.com',  null),
  ('00000000-0000-4000-8000-000000000002', 'Kareem Example',  'kareem@example.com', null),
  ('00000000-0000-4000-8000-000000000003', 'Maryam Example',  'maryam@example.com', null);
insert into seed_people
select ('00000000-0000-4000-8000-0000000001' || to_char(n, 'FM00'))::uuid,
       name || ' Example',
       'parent' || to_char(n, 'FM00') || '@example.com',
       '+141355501' || to_char(n, 'FM00')
from unnest(array[
  'Amina', 'Bilal', 'Farah', 'Hamid', 'Iman', 'Jamal', 'Khadija', 'Latif', 'Mariam', 'Nadia',
  'Omar', 'Rania', 'Sami', 'Tariq', 'Widad', 'Yasmin', 'Zahir'
]) with ordinality as parents (name, n);
insert into seed_people values
  ('00000000-0000-4000-8000-000000000118', 'Hana Example', null, '+14135550118');

-- The logins, as Supabase Auth would have made them. Auth cannot read a login whose token columns
-- are null, so they are empty. There are no passwords: sign in with a code, which the local email
-- inbox shows at http://127.0.0.1:54324.
insert into auth.users (
  instance_id, id, aud, role, email, email_confirmed_at, phone, phone_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated',
       email, case when email is not null then now() end,
       case when email is null then ltrim(phone, '+') end, case when email is null then now() end,
       case when email is null then '{"provider": "phone", "providers": ["phone"]}'::jsonb
            else '{"provider": "email", "providers": ["email"]}'::jsonb end,
       '{}', now(), now(), '', '', '', ''
from seed_people;
insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
select id::text, id,
       case when email is null then jsonb_build_object('sub', id, 'phone', ltrim(phone, '+'))
            else jsonb_build_object('sub', id, 'email', email, 'email_verified', true) end,
       case when email is null then 'phone' else 'email' end, now(), now()
from seed_people;

-- Only the first parents have agreed to be texted.
insert into public.profiles (id, full_name, email, phone, sms_agreed_at)
select id, full_name, email, phone,
       case when phone is not null and right(phone, 2)::integer in (1, 2, 3, 18) then now() end
from seed_people;

insert into public.staff (profile_id, display_name, is_admin) values
  ('00000000-0000-4000-8000-000000000001', 'Ustadha Salma',  true),
  ('00000000-0000-4000-8000-000000000002', 'Ustadh Kareem',  false),
  ('00000000-0000-4000-8000-000000000003', 'Ustadha Maryam', false);

insert into public.classes (id, name) values
  ('00000000-0000-4000-8000-000000000201', 'Class 1'),
  ('00000000-0000-4000-8000-000000000202', 'Class 2');

insert into public.class_teachers (class_id, teacher_id) values
  ('00000000-0000-4000-8000-000000000201', '00000000-0000-4000-8000-000000000002'),
  ('00000000-0000-4000-8000-000000000202', '00000000-0000-4000-8000-000000000003');

-- Students 1 to 10 are in Class 1, and 11 to 20 in Class 2. They have no set-up yet, like any new
-- student.
insert into public.students (id, full_name, class_id)
select ('00000000-0000-4000-8000-0000000003' || to_char(n, 'FM00'))::uuid,
       name || ' Example',
       case when n <= 10 then '00000000-0000-4000-8000-000000000201'::uuid
            else '00000000-0000-4000-8000-000000000202'::uuid end
from unnest(array[
  'Yusuf', 'Aisha', 'Ibrahim', 'Zaynab', 'Musa', 'Hafsa', 'Dawud', 'Sumayya', 'Ismail', 'Ruqayya',
  'Idris', 'Safiya', 'Haroon', 'Asma', 'Sulayman', 'Layla', 'Yunus', 'Huda', 'Zakariya', 'Noor'
]) with ordinality as students (name, n);

-- parent01 has Yusuf (1) and Safiya (12). parent02 is Yusuf's other parent. Kareem has Idris (11).
-- Hana, who only gets texts, has Aisha (2). parent03 to parent17 have the other children.
-- Two children share a parent, so that no child is left without one: 3 to 10 and 13 to 20 are 16
-- children for 15 parents, and Noor (20) goes to parent03 as well.
insert into public.guardians (profile_id, student_id)
select ('00000000-0000-4000-8000-000000000' || parent)::uuid,
       ('00000000-0000-4000-8000-0000000003' || student)::uuid
from (values
  ('101', '01'), ('101', '12'), ('102', '01'), ('002', '11'), ('118', '02'),
  ('103', '03'), ('104', '04'), ('105', '05'), ('106', '06'), ('107', '07'), ('108', '08'),
  ('109', '09'), ('110', '10'), ('111', '13'), ('112', '14'), ('113', '15'), ('114', '16'),
  ('115', '17'), ('116', '18'), ('117', '19'), ('103', '20')
) as links (parent, student);
