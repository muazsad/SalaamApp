-- A made-up school, for the local database and the test site: two classes, 25 students, three staff and
-- their parents. `npx supabase db reset` empties the local database and loads this again.
--
-- Nobody here is real. The email addresses end in example.com and the phone numbers are 555-01xx,
-- both of which are set aside so that they never reach anyone.
--
-- Everyone has lessons up to the last school day, so that a teacher can go on where they stopped and a
-- parent has something to read. Only Aisha and Noor are new: they have no set-up and no lessons yet.
-- An admin sees early warnings about a few of them: Haroon has had no new sabaq for 8 school days, Yahya's
-- last three dhors were Fail, and some students with many finished juz have not recited all of them lately.
-- Huda and Zakariya in Class 2 are on the schedule Quran only: from Monday to Thursday, starting at 11.
--
--   admin@example.com       admin
--   kareem@example.com      teaches Class 1, and is a parent of Idris in Class 2
--   maryam@example.com      teaches Class 2
--   parent01@example.com    a parent of two children, one in each class: Yusuf and Safiya
--   parent02@example.com    the other parent of Yusuf
--   parent03@example.com    a parent of three children, two in Class 1 and one in Class 2
--   parent04@example.com    and so on to parent17@example.com, with one or two children each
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

insert into public.profiles (id, full_name, email, phone)
select id, full_name, email, phone from seed_people;

insert into public.staff (profile_id, display_name, is_admin) values
  ('00000000-0000-4000-8000-000000000001', 'Ustadha Salma',  true),
  ('00000000-0000-4000-8000-000000000002', 'Ustadh Kareem',  false),
  ('00000000-0000-4000-8000-000000000003', 'Ustadha Maryam', false);

-- A week off, in a month or so.
insert into public.school_breaks (name, starts_on, ends_on)
select 'Made-up break', monday, monday + 6
from (select private.school_today() + 36 - extract(isodow from private.school_today())::integer as monday) as later;

insert into public.classes (id, name) values
  ('00000000-0000-4000-8000-000000000201', 'Class 1'),
  ('00000000-0000-4000-8000-000000000202', 'Class 2');

insert into public.class_teachers (class_id, teacher_id) values
  ('00000000-0000-4000-8000-000000000201', '00000000-0000-4000-8000-000000000002'),
  ('00000000-0000-4000-8000-000000000202', '00000000-0000-4000-8000-000000000003');

-- Students 1 to 10 and 21 to 25 are in Class 1, and 11 to 20 in Class 2.
insert into public.students (id, full_name, class_id)
select ('00000000-0000-4000-8000-0000000003' || to_char(n, 'FM00'))::uuid,
       name || ' Example',
       case when n <= 10 or n > 20 then '00000000-0000-4000-8000-000000000201'::uuid
            else '00000000-0000-4000-8000-000000000202'::uuid end
from unnest(array[
  'Yusuf', 'Aisha', 'Ibrahim', 'Zaynab', 'Musa', 'Hafsa', 'Dawud', 'Sumayya', 'Ismail', 'Ruqayya',
  'Idris', 'Safiya', 'Haroon', 'Asma', 'Sulayman', 'Layla', 'Yunus', 'Huda', 'Zakariya', 'Noor',
  'Bilal', 'Maryam', 'Yahya', 'Khadija', 'Umar'
]) with ordinality as students (name, n);

insert into public.schedules (id, name, days, starts_at) values
  ('00000000-0000-4000-8000-000000000401', 'Quran only', '{1,2,3,4}', '11:00');
update public.students set schedule_id = '00000000-0000-4000-8000-000000000401'
where id in ('00000000-0000-4000-8000-000000000318', '00000000-0000-4000-8000-000000000319');

-- parent01 has Yusuf (1) and Safiya (12). parent02 is Yusuf's other parent. Kareem has Idris (11).
-- Hana, who only gets texts, has Aisha (2). parent03 to parent17 have the other children.
-- Two children share a parent, so that no child is left without one: 3 to 10 and 13 to 20 are 16
-- children for 15 parents, and Noor (20) goes to parent03 as well. Students 21 to 25 are brothers and
-- sisters of 3 to 7.
insert into public.guardians (profile_id, student_id)
select ('00000000-0000-4000-8000-000000000' || parent)::uuid,
       ('00000000-0000-4000-8000-0000000003' || student)::uuid
from (values
  ('101', '01'), ('101', '12'), ('102', '01'), ('002', '11'), ('118', '02'),
  ('103', '03'), ('104', '04'), ('105', '05'), ('106', '06'), ('107', '07'), ('108', '08'),
  ('109', '09'), ('110', '10'), ('111', '13'), ('112', '14'), ('113', '15'), ('114', '16'),
  ('115', '17'), ('116', '18'), ('117', '19'), ('103', '20'),
  ('103', '21'), ('104', '22'), ('105', '23'), ('106', '24'), ('107', '25')
) as links (parent, student);

-- Only the first parents have agreed to be texted, and so has Hana, who has no app. Texting itself is switched off.
insert into public.text_wordings (version, words) values
  ('Made-up 1', 'Yes, text me. I agree to receive recurring automated text messages from Made-up Quran School at the mobile number below about my child''s absences. Message frequency varies. Message and data rates may apply. Reply HELP for help or STOP to stop at any time. I do not have to agree to texts to enroll my child.');
insert into public.text_agreements (id, profile_id, phone, agreed_on, how, wording, recorded_by, confirmed_at)
select ('00000000-0000-4000-8000-0000000009' || right(phone, 2))::uuid, id, phone, private.school_today() - 30, 'enrollment_form', 'Made-up 1',
       '00000000-0000-4000-8000-000000000001', now()
from public.profiles where right(phone, 2)::integer in (1, 2, 3, 18);

-- Lessons --------------------------------------------------------------------
-- Made up like everything else, and dated back from today, so that they never grow old. The first
-- school day back is 1. What happens on a day is written next to its number.

insert into public.student_setup (student_id, lines_per_page, print_name, current_juz, surah_order) values
  ('00000000-0000-4000-8000-000000000301', 15, 'Made-up Madani print', 5,  'forward'),
  ('00000000-0000-4000-8000-000000000312', 13, 'Made-up 13-line print', 30, 'backward'),
  ('00000000-0000-4000-8000-000000000311', 15, null,                    1,  'forward');

insert into public.finished_juz (student_id, juz, finished_on)
select student::uuid, juz, private.school_today() - days_ago
from (values
  ('00000000-0000-4000-8000-000000000301', 1, 610), ('00000000-0000-4000-8000-000000000301', 2, 430),
  ('00000000-0000-4000-8000-000000000301', 3, 260), ('00000000-0000-4000-8000-000000000301', 30, 800),
  ('00000000-0000-4000-8000-000000000311', 30, 40)
) as finished (student, juz, days_ago);

create temporary table seed_days on commit drop as
select row_number() over (order by day desc) as back, day
from (select private.school_today() - n as day from generate_series(1, 90) as n) as days
where extract(isodow from day) = any ((select school_days from public.school_settings)::integer[]);

create or replace function pg_temp.seed_lesson(
  student uuid, teacher uuid, on_day date, which public.recitation_kind, dhor smallint, portion jsonb,
  how public.recitation_result, counted integer default null, teacher_note text default null
) returns void language plpgsql as $$
declare
  r public.recitations := jsonb_populate_record(null::public.recitations, portion);
  saved uuid;
begin
  insert into public.recitations (
    student_id, day, kind, slot, juz, start_surah, start_ayah, end_surah, end_ayah, lines,
    page_from, page_to, quarters, result, note, recorded_by
  ) values (
    student, on_day, which, dhor, r.juz, r.start_surah, r.start_ayah, r.end_surah, r.end_ayah, r.lines,
    r.page_from, r.page_to, r.quarters, how, teacher_note, teacher
  ) returning id into saved;
  if counted is not null then
    insert into public.recitation_mistakes (recitation_id, mistakes) values (saved, counted);
  end if;
  insert into public.attendance (student_id, day, status, marked_by) values (student, on_day, 'present', teacher)
  on conflict do nothing;
end $$;

do $$
declare
  yusuf  constant uuid := '00000000-0000-4000-8000-000000000301';
  idris  constant uuid := '00000000-0000-4000-8000-000000000311';
  safiya constant uuid := '00000000-0000-4000-8000-000000000312';
  kareem constant uuid := '00000000-0000-4000-8000-000000000002';
  maryam constant uuid := '00000000-0000-4000-8000-000000000003';
  -- Whole short surahs, from the end of the Quran backwards, each with its last ayah.
  short_surahs constant integer[] := '{{114,6},{113,5},{112,4},{111,5},{110,3},{109,6},{108,3},{107,7},{106,4},{105,5},{104,9},{103,3}}';
  one record;
  ayah integer := 24;       -- where Yusuf's sabaq is, in An-Nisa
  idris_ayah integer := 1;  -- where Idris's is, in Al-Baqarah
  how public.recitation_result;
  friday date := private.school_today() - 14 - (extract(isodow from private.school_today())::integer + 2) % 7;
begin
  for one in select back, day from seed_days where back <= 45 order by back desc loop
    -- Yusuf, taught by Ustadh Kareem
    if one.back = 3 then      -- absent
      insert into public.attendance values (yusuf, one.day, 'absent', kareem);
    elsif one.back = 5 then   -- excused
      insert into public.attendance values (yusuf, one.day, 'excused', kareem);
    elsif one.back <> 8 then  -- on day 8 nothing was recorded at all
      if one.back in (2, 17) then
        insert into public.attendance (student_id, day, status, marked_by, arrived_at)
        values (yusuf, one.day, 'late', kareem, case one.back when 2 then '08:25' else '09:10' end::time);
      end if;
      how := case when one.back % 9 = 7 then 'fail' when one.back % 4 = 2 then 'mistakes' else 'good' end;
      perform pg_temp.seed_lesson(yusuf, kareem, one.day, 'sabaq', 1::smallint,
        jsonb_build_object('start_surah', 4, 'start_ayah', ayah, 'end_surah', 4, 'end_ayah', ayah + 1, 'lines', 6 + one.back % 3),
        how, case when how <> 'good' then 4 end,
        case one.back when 1 then 'Fluent sabaq today. Please listen to the first half of Juz 2 at home tonight.' end);
      if how <> 'fail' then
        ayah := ayah + 2;
      end if;
      if one.back <> 12 then  -- only a sabaq on day 12
        perform pg_temp.seed_lesson(yusuf, kareem, one.day, 'sabaq_para', 1::smallint,
          jsonb_build_object('juz', 5, 'page_from', 82, 'page_to', 83 + (ayah - 24) / 8),
          case when one.back % 5 = 1 then 'mistakes' else 'good' end::public.recitation_result,
          case when one.back % 5 = 1 then 3 end);
        perform pg_temp.seed_lesson(yusuf, kareem, one.day, 'dhor', 1::smallint,
          jsonb_build_object('juz', case when one.back <= 2 then 2 else one.back / 2 % 4 + 1 end,
                             'quarters', case when one.back = 1 or one.back > 2 and one.back % 2 = 0 then '[1, 2]' else '[3, 4]' end::jsonb),
          case when one.back = 1 then 'fail' else 'good' end::public.recitation_result,
          case when one.back = 1 then 11 end,
          case one.back when 2 then 'The second half of Juz 2 was much better than last week.' end);
      end if;
      if one.back <= 10 then  -- lately also a second dhor
        perform pg_temp.seed_lesson(yusuf, kareem, one.day, 'dhor', 2::smallint,
          jsonb_build_object('juz', case when one.back = 1 then 3 else 30 end, 'quarters', '[1, 2, 3, 4]'::jsonb), 'good', 0);
      end if;
    end if;

    -- Idris, taught by Ustadha Maryam
    if one.back <= 25 then
      how := case when one.back % 6 = 1 then 'mistakes' else 'good' end;
      perform pg_temp.seed_lesson(idris, maryam, one.day, 'sabaq', 1::smallint,
        jsonb_build_object('start_surah', 2, 'start_ayah', idris_ayah, 'end_surah', 2, 'end_ayah', idris_ayah + 2, 'lines', 5),
        how, case when how = 'mistakes' then 5 end,
        case one.back when 1 then 'Please practise the last ayah slowly.' end);
      idris_ayah := idris_ayah + 3;
      perform pg_temp.seed_lesson(idris, maryam, one.day, 'dhor', 1::smallint,
        jsonb_build_object('juz', 30, 'quarters', jsonb_build_array(4 - one.back % 4)), 'good', 1);
    end if;

    -- Safiya, taught by Ustadha Maryam. New this month, without a finished juz.
    if one.back <= 12 then
      perform pg_temp.seed_lesson(safiya, maryam, one.day, 'sabaq', 1::smallint,
        jsonb_build_object('start_surah', short_surahs[13 - one.back][1], 'start_ayah', 1,
                           'end_surah', short_surahs[13 - one.back][1], 'end_ayah', short_surahs[13 - one.back][2], 'lines', 3),
        'good', null, case one.back when 1 then 'A lovely, clear lesson.' end);
    end if;
  end loop;

  -- Yusuf's tests on Juz 4: one to repeat, then one passed on a Friday, which is not a school day.
  perform pg_temp.seed_lesson(yusuf, kareem, (select day from seed_days where back = 40), 'juz_test', 1::smallint,
    '{"juz": 4, "quarters": [1, 2, 3, 4]}', 'fail', 14);
  perform pg_temp.seed_lesson(yusuf, kareem, friday, 'juz_test', 1::smallint,
    '{"juz": 4, "quarters": [1, 2, 3, 4]}', 'good', 1, 'Yusuf came in on a Friday for this test. Well done.');
  insert into public.finished_juz values (yusuf, 4, friday);

  insert into public.next_portions (student_id, kind, slot, juz, start_surah, start_ayah, page_from, quarters, is_repeat, due_on) values
    (yusuf,  'sabaq',      1, null, 4,    ayah, null, null,        false, null),
    (yusuf,  'sabaq_para', 1, 5,    null, null, 82,   null,        false, null),
    (yusuf,  'dhor',       1, 2,    null, null, null, '{1,2}',     true,  null),
    (yusuf,  'dhor',       2, 4,    null, null, null, '{1,2,3,4}', false, null),
    (yusuf,  'juz_test',   1, 1,    null, null, null, '{1,2,3,4}', false,
      (select min(d) from generate_series(private.school_today() + 5, private.school_today() + 12, interval '1 day') as d
       where extract(isodow from d) = 6)),
    (idris,  'sabaq',      1, null, 2,    idris_ayah, null, null,  false, null),
    (idris,  'dhor',       1, 30,   null, null, null, '{4}',       false, null),
    (safiya, 'sabaq',      1, null, 102,  1,    null, null,        false, null);
end $$;

-- Everybody else. Each row is one student: the lines on a page, the juz, the finished ones, where the
-- sabaq was 20 school days ago (surah and ayah), how many ayahs and lines a day, and the first page.
do $$
declare
  one record;
  on_day record;
  who uuid;
  teacher uuid;
  ayah integer;
  half integer;   -- how many dhors so far. Each is half a juz, in the order of the finished ones.
  mix integer;    -- spreads the results over the days, so that no two students are alike
  how public.recitation_result;
  dhor_how public.recitation_result;
  dhor jsonb;
begin
  for one in select * from (values
    -- student, lines on a page, juz, finished, surah, ayah, ayahs, lines, page
    ( 3,   13,  3, '{1,2}'::integer[],                               2, 255, 1,  7,   58),
    ( 4,   15,  4, '{1,2,3}',                                        3, 100, 3,  6,   62),
    ( 5,   16, 18, '{1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17}',    23,  20, 4,  4,  313),
    ( 6,   15,  2, '{1,30}',                                         2, 150, 2,  4,   22),
    ( 7, null,  1, '{30}',                                           2,  30, 2,  4,    2),
    ( 8,   13,  5, '{1,2,3,4}',                                      4,  30, 3,  8,  114),
    ( 9,   15,  7, '{1,2,3,4,5,6}',                                  6,   1, 3,  6,  122),
    (10,    9, 29, '{30}',                                          67,   1, 1,  2, 1766),
    (13,   15,  2, '{1}',                                            2, 200, 2,  4,   22),
    (14,   13,  4, '{1,2,3}',                                        3, 120, 3,  7,   86),
    (15,   15,  8, '{1,2,3,4,5,6,7}',                                7,   1, 4,  6,  142),
    (16,   16,  1, '{30}',                                           2,  60, 2,  4,    2),
    (17,   15,  6, '{1,2,3,4,5}',                                    5,   1, 2,  8,  102),
    (18,   15, 17, '{1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16}',      21,  20, 4,  5,  322),
    (19, null,  3, '{1,2,30}',                                       3,  30, 2,  3,   42),
    (21,   17, 10, '{1,2,3,4,5,6,7,8,9}',                            9,   1, 3,  6,  147),
    (22,   15, 12, '{1,2,3,4,5,6,7,8,9,10,11}',                     11,  10, 4,  8,  222),
    (23,   15,  3, '{1,2}',                                          3,   5, 3,  5,   42),
    (24,   14, 21, '{1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20}', 30, 1, 2, 3, 489),
    (25,   15, 15, '{1,2,3,4,5,6,7,8,9,10,11,12,13,14}',            17,   5, 4,  5,  282)
  ) as made (n, print, juz, finished, surah, first_ayah, ayahs, lines, page) loop
    who := ('00000000-0000-4000-8000-0000000003' || to_char(one.n, 'FM00'))::uuid;
    teacher := case when one.n <= 10 or one.n > 20 then '00000000-0000-4000-8000-000000000002' else '00000000-0000-4000-8000-000000000003' end;
    insert into public.student_setup (student_id, lines_per_page, print_name, current_juz)
    values (who, one.print, case when one.print is null then 'Made-up old print' end, one.juz);
    insert into public.finished_juz (student_id, juz, finished_on)
    select who, juz, private.school_today() - 40 - 70 * (cardinality(one.finished) - nth)::integer
    from unnest(one.finished) with ordinality as done (juz, nth);

    ayah := one.first_ayah;
    half := one.n;
    for on_day in select back, day from seed_days where back <= 20 order by back desc loop
      continue when one.n in (18, 19) and extract(isodow from on_day.day) = 6;  -- Quran only
      if (one.n * 7 + on_day.back * 5) % 23 = 0 then
        insert into public.attendance values (who, on_day.day, 'absent', teacher);
        continue;
      end if;
      mix := (one.n * 5 + on_day.back * 3) % 11;
      how := case when mix = 0 then 'fail' when mix <= 2 then 'mistakes' else 'good' end;
      dhor_how := case when mix = 5 or (one.n = 23 and on_day.back <= 3) then 'fail' when mix = 7 then 'mistakes' else 'good' end;
      dhor := jsonb_build_object('juz', one.finished[half / 2 % cardinality(one.finished) + 1],
                                 'quarters', case half % 2 when 0 then '[1, 2]' else '[3, 4]' end::jsonb);
      if one.n = 13 and on_day.back <= 8 then
        how := 'fail';  -- no sabaq at all, so nothing moves on
      else
        perform pg_temp.seed_lesson(who, teacher, on_day.day, 'sabaq', 1::smallint,
          jsonb_build_object('start_surah', one.surah, 'start_ayah', ayah, 'end_surah', one.surah, 'end_ayah', ayah + one.ayahs - 1, 'lines', one.lines),
          how, case how when 'fail' then 9 when 'mistakes' then 3 end, case how when 'fail' then 'Please listen to this at home tonight.' end);
      end if;
      perform pg_temp.seed_lesson(who, teacher, on_day.day, 'sabaq_para', 1::smallint,
        jsonb_build_object('juz', one.juz, 'page_from', one.page, 'page_to', one.page + 4 + (20 - on_day.back) / 4), 'good');
      perform pg_temp.seed_lesson(who, teacher, on_day.day, 'dhor', 1::smallint, dhor,
        dhor_how, case dhor_how when 'fail' then 8 when 'mistakes' then 2 end);
      if how <> 'fail' then
        ayah := ayah + one.ayahs;
      end if;
      if dhor_how <> 'fail' then
        half := half + 1;
      end if;
    end loop;

    insert into public.next_portions (student_id, kind, juz, start_surah, start_ayah, page_from, quarters) values
      (who, 'sabaq',      null,    one.surah, ayah, null,     null),
      (who, 'sabaq_para', one.juz, null,      null, one.page, null),
      (who, 'dhor', one.finished[half / 2 % cardinality(one.finished) + 1], null, null, null,
        case half % 2 when 0 then '{1,2}' else '{3,4}' end::smallint[]);
  end loop;
end $$;

-- School grades --------------------------------------------------------------
-- Once a week, on a school day, for the last twelve weeks. Everyone takes three or four school classes, but
-- Noor, who only comes for the Quran. Aisha is new and has no grades yet. In the end three students are under
-- 70: Musa in Math, Ruqayya in Science, and Layla in English and Social Studies.

insert into public.courses (id, name) values
  ('00000000-0000-4000-8000-000000000401', 'English'),
  ('00000000-0000-4000-8000-000000000402', 'Math'),
  ('00000000-0000-4000-8000-000000000403', 'Science'),
  ('00000000-0000-4000-8000-000000000404', 'Social Studies');

insert into public.course_students (student_id, course_id)
select s.id, c.id
from public.students s cross join public.courses c
where s.full_name <> 'Noor Example'
  and (c.name <> 'Social Studies' or right(s.id::text, 2)::integer % 2 = 0);

insert into public.grades (student_id, course_id, day, grade, percent_complete, missing_work, recorded_by)
select made.student_id, made.course_id, made.day,
       least(100, made.start + made.change * (12 - made.week) + made.wobble),
       case when made.week % 3 = 0 then null else 4 + 4 * (12 - made.week) end,  -- not entered every week
       case when made.week % 4 = 1 then (made.n + made.c) % 4 end,
       case when made.n <= 10 or made.n > 20 then '00000000-0000-4000-8000-000000000002'::uuid
            else '00000000-0000-4000-8000-000000000003'::uuid end
from (
  select cs.student_id, cs.course_id, d.day, n, c, (d.back + 3) / 5 as week,
         case when (n, c) in ((5, 2), (16, 1), (16, 4)) then 79 when (n, c) = (10, 3) then 55 else 74 + (n * 7 + c * 5) % 17 end as start,
         case when (n, c) in ((5, 2), (16, 1), (16, 4)) then -1.5 else 0.5 * ((n + c) % 3) end as change,
         ((n * 3 + c * 7 + d.back * (d.back + n)) % 11 - 5) * 0.5 as wobble
  from public.course_students cs
  cross join lateral (select right(cs.student_id::text, 2)::integer as n, right(cs.course_id::text, 1)::integer as c) as numbers
  cross join seed_days d
  where d.back % 5 = 2 and d.back <= 57
) as made
where made.n <> 2;

-- Reported absences ----------------------------------------------------------
-- Ruqayya is ill today, and nobody has answered yet. Yusuf goes to a wedding next week, and is excused.

insert into public.absence_reports (id, student_id, first_day, last_day, reason, status, reported_by, decided_by, decided_at)
select made.id::uuid, s.id, private.school_today() + made.first_in, private.school_today() + made.last_in, made.reason, made.status::public.report_status,
       (select g.profile_id from public.guardians g where g.student_id = s.id order by g.profile_id limit 1),
       case made.status when 'excused' then '00000000-0000-4000-8000-000000000001'::uuid end,
       case made.status when 'excused' then now() end
from (values
  ('00000000-0000-4000-8000-000000000501', 'Ruqayya Example', 0, 0, 'Fever since last night', 'waiting'),
  ('00000000-0000-4000-8000-000000000502', 'Yusuf Example',   7, 9, 'A wedding in the family', 'excused')
) as made (id, name, first_in, last_in, reason, status)
join public.students s on s.full_name = made.name;

-- Announcements --------------------------------------------------------------
-- The first parent has read the oldest one.

insert into public.announcements (id, text, class_ids, posted_on, posted_at)
select made.id::uuid, made.text, made.class_ids, private.school_today() - made.days_ago, now() - make_interval(days => made.days_ago)
from (values
  ('00000000-0000-4000-8000-000000000601', 'Picture day is next Tuesday. Students can wear what they like.', null, 1),
  ('00000000-0000-4000-8000-000000000602', E'Class 1 visits the library on Thursday.\n\nPlease send a water bottle and a light lunch. We are back before the end of the day.', array['00000000-0000-4000-8000-000000000201']::uuid[], 2),
  ('00000000-0000-4000-8000-000000000603', 'The parking lot is being repaired this week. Please use the side entrance.', null, 6)
) as made (id, text, class_ids, days_ago);

insert into public.announcement_reads (announcement_id, profile_id) values
  ('00000000-0000-4000-8000-000000000603', '00000000-0000-4000-8000-000000000101');
