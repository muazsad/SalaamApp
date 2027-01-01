-- A made-up school as big as the real one can get, after a whole school year: one class of 60 and five of 20, 30
-- students who have left, and 200 school days of lessons, attendance, grades, reports, announcements and messages.
-- It is only for measuring how fast the screens are, on a computer of ours: scripts/big-school.mjs loads it into the
-- local database, next to the small made-up school of seed.sql, and can reach no other database.
--
-- Nobody here is real. Every number comes from a formula, so that the school is the same each time. Today is a school
-- day whatever day it is, and half of each class has been heard.
--
--   speed-teacher@example.com   teaches the class of 60
--   speed-parent@example.com    a parent of three children, two of them in the class of 60
--   admin@example.com           the admin of seed.sql
begin;
set local client_min_messages = warning;

do $$
begin
  if exists (select from public.profiles where email is not null and email not like '%@example.com') then
    raise exception 'Somebody here has a real email. Nothing was changed.';
  end if;
  if exists (select from public.classes where name = 'Class of 60') then
    raise exception 'The big school is here already. "npx supabase db reset" takes it away.';
  end if;
end $$;

-- The same "random" number between 0 and most - 1 for the same question.
create function pg_temp.some(question text, most integer) returns integer
language sql immutable as $$ select abs(hashtext(question) % most) $$;
create function pg_temp.id(what integer, n integer) returns uuid
language sql immutable as $$ select ('00000000-0000-4000-9000-' || to_char(what, 'FM00') || to_char(n, 'FM0000000000'))::uuid $$;

-- Days ----------------------------------------------------------------------------
-- Five days a week with a gap, as at the school (Monday to Thursday and Saturday), turned so that today is one.

update public.school_settings set school_days = array(
  select (extract(isodow from private.school_today())::integer + ahead + 6) % 7 + 1 from unnest(array[0, 1, 2, 4, 5]) as ahead order by 1
)::smallint[];
insert into public.school_breaks (name, starts_on, ends_on) values
  ('Big school: winter', private.school_today() - 70, private.school_today() - 57),
  ('Big school: spring', private.school_today() - 168, private.school_today() - 162);

create temporary table days on commit drop as
select row_number() over (order by day desc)::integer as back, day
from (select private.school_today() - n as day from generate_series(1, 320) as n) as every
where private.is_school_day(day)
order by day desc
limit 200;
create unique index on days (back);

-- People ---------------------------------------------------------------------------

create temporary table people on commit drop as
  select pg_temp.id(1, n) as id, 'Teacher ' || n || ' Example' as full_name, case n when 1 then 'speed-teacher' else 'speed-teacher' || n end || '@example.com' as email
  from generate_series(1, 6) as n
union all
  select pg_temp.id(2, n), (array['Amina', 'Bilal', 'Farah', 'Hamid', 'Iman', 'Jamal', 'Khadija', 'Latif', 'Mariam', 'Nadia'])[n % 10 + 1] || ' Bigschool ' || n,
         case n when 1 then 'speed-parent' else 'speed-parent' || n end || '@example.com'
  from generate_series(1, 250) as n;

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                        confirmation_token, recovery_token, email_change, email_change_token_new)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, now(), '{"provider": "email", "providers": ["email"]}', '{}', now(), now(), '', '', '', ''
from people;
insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
select id::text, id, jsonb_build_object('sub', id, 'email', email, 'email_verified', true), 'email', now(), now() from people;
insert into public.profiles (id, full_name, email) select id, full_name, email from people;
insert into public.staff (profile_id, display_name, is_admin) select pg_temp.id(1, n), 'Ustadh Number ' || n, n = 6 from generate_series(1, 6) as n;

insert into public.classes (id, name) select pg_temp.id(3, n), case n when 1 then 'Class of 60' else 'Class of 20, number ' || n end from generate_series(1, 6) as n;
insert into public.class_teachers (class_id, teacher_id) select pg_temp.id(3, n), pg_temp.id(1, n) from generate_series(1, 6) as n;
insert into public.schedules (id, name, days, starts_at)
select pg_temp.id(4, 1), 'Big school: Quran only', school_days[1:4], '11:00' from public.school_settings;

-- 1 to 60 in the big class, 61 to 160 in the others. 161 to 190 have left in the course of the year.
create temporary table pupils on commit drop as
select n, pg_temp.id(5, n) as id,
       case when n <= 60 then 1 when n <= 160 then 2 + (n - 61) / 20 else 1 + n % 6 end as class,
       case when n > 160 then private.school_today() - 9 * (n - 160) end as left_on,
       n * 7 % 30 as finished                         -- how many juz: 0 to 29
from generate_series(1, 190) as n;

insert into public.students (id, full_name, class_id, left_on, created_at)
select id, (array['Yusuf', 'Aisha', 'Ibrahim', 'Zaynab', 'Musa', 'Hafsa', 'Dawud', 'Sumayya', 'Ismail', 'Ruqayya'])[n % 10 + 1] || ' Bigschool ' || n,
       pg_temp.id(3, class), left_on, now() - interval '300 days'
from pupils;
update public.students set schedule_id = pg_temp.id(4, 1) where id in (select id from pupils where n % 12 = 0);

-- Two parents for most, and brothers and sisters: 190 students, and the first parent has three of them.
insert into public.guardians (profile_id, student_id)
select pg_temp.id(2, (n - 1) % 140 + 1), id from pupils
union
select pg_temp.id(2, 141 + n % 110), id from pupils where n % 3 > 0
union
select pg_temp.id(2, 1), id from pupils where n in (2, 61);

insert into public.push_tokens (token, profile_id) select 'ExponentPushToken[bigschool' || n || ']', pg_temp.id(2, n) from generate_series(1, 200) as n;

insert into public.student_setup (student_id, lines_per_page, print_name, current_juz) select id, 15, 'Made-up print', finished + 1 from pupils;
insert into public.finished_juz (student_id, juz, finished_on)
select id, juz, private.school_today() - 10 - 45 * (finished - juz) from pupils cross join lateral generate_series(1, finished) as juz;

-- Lessons and attendance --------------------------------------------------------------
-- `surah_sizes` comes from scripts/big-school.mjs, which takes it from the app's own list of surahs.

create temporary table ayahs on commit drop as
select row_number() over (order by surah, ayah)::integer as place, surah, ayah, size
from surah_sizes cross join lateral generate_series(1, size) as ayah;
create unique index on ayahs (place);

create temporary table pupil_days on commit drop as
select p.n, p.id, p.finished, pg_temp.id(1, p.class) as teacher, d.back, d.day, pg_temp.some('here ' || p.n || ' ' || d.back, 100) as luck
from pupils p
cross join (select * from days union all select 0, private.school_today()) as d
where (p.left_on is null or d.day < p.left_on)
  and not (p.n % 12 = 0 and extract(isodow from d.day) = (select school_days[5] from public.school_settings));

insert into public.attendance (student_id, day, status, marked_by, marked_at, arrived_at)
select id, day, (case when luck < 4 then 'absent' when luck < 6 then 'excused' when luck < 11 then 'late' else 'present' end)::public.attendance_status,
       teacher, day + time '12:30', case when luck between 6 and 10 then time '08:10' + luck * interval '3 minutes' end
from pupil_days;

create temporary table lessons on commit drop as
select gen_random_uuid() as id, d.n, d.finished, d.teacher, d.back, d.day, part.kind, part.slot,
       pg_temp.some(part.kind || ' ' || part.slot || ' ' || d.n || ' ' || d.back, 100) as mark,
       d.n * 31 % 2500 + 1 + (200 - d.back) * 3 as place
from pupil_days d
cross join (values ('sabaq', 1), ('sabaq_para', 1), ('dhor', 1), ('dhor', 2), ('juz_test', 1)) as part (kind, slot)
where d.luck >= 6
  and (d.back > 0 or d.n % 2 = 0)                                        -- today, every other student so far
  and (part.kind <> 'dhor' or d.finished > 0)
  and (part.slot = 1 or d.finished > 9)
  and (part.kind <> 'juz_test' or d.finished > 0 and (d.back + d.n) % 20 = 0);

insert into public.recitations (id, student_id, day, kind, slot, juz, start_surah, start_ayah, end_surah, end_ayah, lines, page_from, page_to, quarters,
                                result, note, recorded_by, created_at, updated_at)
select l.id, pg_temp.id(5, l.n), l.day, l.kind::public.recitation_kind, l.slot,
       case l.kind when 'sabaq' then null when 'sabaq_para' then l.finished + 1 else ((200 - l.back) / 2 + l.slot * 5 + l.n) % l.finished + 1 end,
       a.surah, a.ayah, a.surah, least(a.ayah + 2, a.size), case l.kind when 'sabaq' then 4 + l.mark % 6 end,
       case l.kind when 'sabaq_para' then 20 * l.finished + 2 end, case l.kind when 'sabaq_para' then 20 * l.finished + 4 + l.back % 15 end,
       case when l.kind in ('dhor', 'juz_test') then (case l.mark % 3 when 0 then '{1,2}' when 1 then '{3,4}' else '{1,2,3,4}' end)::smallint[] end,
       (case when l.mark < 7 then 'fail' when l.mark < 25 then 'mistakes' else 'good' end)::public.recitation_result,
       case when l.mark % 7 = 0 then 'Made-up note: please listen to this at home tonight, and look at the last two ayahs once more.' end,
       l.teacher, l.day + time '13:00', l.day + time '13:00'
from lessons l
left join ayahs a on l.kind = 'sabaq' and a.place = l.place;
insert into public.recitation_mistakes (recitation_id, mistakes) select id, case when mark < 25 then 1 + mark % 9 else 0 end from lessons where mark < 60;

insert into public.next_portions (student_id, kind, slot, juz, start_surah, start_ayah, page_from, quarters, due_on)
select p.id, 'sabaq'::public.recitation_kind, 1, null::integer, a.surah, a.ayah, null::integer, null::smallint[], null::date from pupils p join ayahs a on a.place = p.n * 31 % 2500 + 604
union all select id, 'sabaq_para', 1, finished + 1, null, null, 20 * finished + 2, null, null from pupils
union all select id, 'dhor', 1, (100 + n) % finished + 1, null, null, null, '{1,2}', null from pupils where finished > 0
union all select id, 'dhor', 2, (105 + n) % finished + 1, null, null, null, '{3,4}', null from pupils where finished > 9
union all select id, 'juz_test', 1, finished, null, null, null, '{1,2,3,4}', private.school_today() + 5 from pupils where finished > 0 and n % 8 = 0;

-- School grades ---------------------------------------------------------------------------
-- Once a week, on another day for each school class. Everyone takes five of the six.

insert into public.courses (id, name) values (pg_temp.id(6, 1), 'Big school: Art'), (pg_temp.id(6, 2), 'Big school: Geography');
create temporary table taken on commit drop as
select p.n, p.id as student_id, c.id as course_id, c.nth, p.left_on, pg_temp.id(1, p.class) as teacher
from pupils p join (select id, row_number() over (order by id)::integer as nth from public.courses) as c on c.nth % 6 <> p.n % 6;
insert into public.course_students (student_id, course_id) select student_id, course_id from taken;
insert into public.grades (student_id, course_id, day, grade, percent_complete, missing_work, recorded_by)
select t.student_id, t.course_id, d.day, 60 + pg_temp.some('grade ' || t.n || ' ' || t.nth || ' ' || d.back, 80) * 0.5,
       case when d.back % 3 > 0 then (200 - d.back) / 2 end, case when d.back % 4 = 0 then t.n % 4 end, t.teacher
from taken t join days d on d.back % 5 = t.nth % 5 and (t.left_on is null or d.day < t.left_on);

-- Reports, announcements and messages -------------------------------------------------------

insert into public.absence_reports (id, student_id, first_day, last_day, reason, status, reported_by, reported_at)
select pg_temp.id(7, p.n * 100 + k), p.id, private.school_today() + 3 - k * 45 - p.n % 7, private.school_today() + 4 - k * 45 - p.n % 7,
       'Made-up reason: a fever since last night',
       (case when k = 0 and p.n % 15 > 0 then 'waiting' when p.n % 5 = 0 then 'not_excused' else 'excused' end)::public.report_status,
       pg_temp.id(2, (p.n - 1) % 140 + 1), now() - k * interval '45 days'
from pupils p cross join generate_series(0, 6) as k where p.left_on is null and (k > 0 or p.n % 10 = 0);

insert into public.announcements (id, text, class_ids, posted_on, posted_at)
select pg_temp.id(8, n), 'Made-up announcement ' || n || '. ' || repeat('Please send a water bottle and a light lunch. ', 1 + n % 8),
       case when n % 3 = 0 then array[pg_temp.id(3, n / 3 % 6 + 1)] end, private.school_today() - 2 * n, now() - n * interval '2 days'
from generate_series(1, 150) as n;
insert into public.announcement_reads (announcement_id, profile_id)
select a.id, p.id from public.announcements a join people p on p.email like 'speed-parent%' where a.posted_on < private.school_today() - 3;

-- A daily record for each parent and day, and the alerts about every absence. Those of today come from the attendance.
-- Parents without the app are in the queue too: after five tries the sender leaves their messages alone.
insert into public.messages (profile_id, student_id, day, kind, title, body, send_after, sent_at, attempts, last_error)
select m.profile_id, m.student_id, m.day, m.kind::public.message_kind, 'Made-up title', m.body, m.due,
       case when has_phone then m.due + interval '1 minute' end, case when has_phone then 1 else 5 end, case when not has_phone then 'no_phone' end
from (
  select g.profile_id, d.id as student_id, d.day, case when d.luck < 4 then 'absence' else 'daily_record' end as kind,
         case when d.luck < 4 then 'If you think this is a mistake, please contact the school.' else repeat('Sabaq: made up. Good. ', 10) end as body, d.day + time '22:00' as due
  from pupil_days d join public.guardians g on g.student_id = d.id where d.back > 0 and d.luck not between 4 and 5
  union all
  select s.profile_id, d.id, d.day, 'absence_review', 'If this is wrong, please correct it before parents are told.', d.day + time '12:32'
  from pupil_days d cross join public.staff s where d.back > 0 and d.luck < 4 and s.is_admin
) as m cross join lateral (select exists (select from public.push_tokens p where p.profile_id = m.profile_id) as has_phone) as phone;

insert into private.saves (id, saved_at) select gen_random_uuid(), now() - n * interval '2 minutes' from generate_series(1, 4000) as n;

commit;

-- What a real database does by itself, a while after many changes.
set client_min_messages = error;
vacuum analyze;
