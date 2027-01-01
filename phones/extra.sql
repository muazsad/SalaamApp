-- Scratch only. Today in the made-up school, as it is halfway through a lesson, for the pictures of the stores.
update auth.users set encrypted_password = extensions.crypt('made-up-for-tests', extensions.gen_salt('bf', 4)) where email is not null;
update public.students set schedule_id = null;
-- No illness in a public picture, also not a made-up one.
update public.absence_reports set reason = 'Visiting family' where reason = 'Fever since last night';
insert into public.attendance (student_id, day, status, marked_by, arrived_at)
select id, private.school_today(),
       (case right(id::text, 2) when '21' then 'absent' when '10' then 'absent' when '07' then 'late' else 'present' end)::public.attendance_status,
       '00000000-0000-4000-8000-000000000002', case right(id::text, 2) when '07' then '08:20'::time end
from public.students where class_id = '00000000-0000-4000-8000-000000000201'
on conflict do nothing;
insert into public.recitations (student_id, day, kind, slot, juz, start_surah, start_ayah, end_surah, end_ayah, lines, page_from, page_to, quarters, result, recorded_by)
select s.id, private.school_today(), n.kind, 1::smallint, n.juz, n.start_surah, n.start_ayah,
       n.start_surah, case when n.kind = 'sabaq' then n.start_ayah + 1 end, case when n.kind = 'sabaq' then 6 end,
       n.page_from, case when n.kind = 'sabaq_para' then n.page_from + 5 end, n.quarters, made.how::public.recitation_result, '00000000-0000-4000-8000-000000000002'
from (values ('03', 'sabaq', 'good'), ('03', 'sabaq_para', 'good'), ('03', 'dhor', 'mistakes'), ('08', 'sabaq', 'good'), ('08', 'sabaq_para', 'good'), ('08', 'dhor', 'good'),
             ('04', 'sabaq', 'good'), ('04', 'sabaq_para', 'good'), ('06', 'sabaq', 'mistakes'), ('09', 'sabaq', 'good'), ('07', 'sabaq', 'good'), ('07', 'sabaq_para', 'mistakes'), ('24', 'sabaq', 'good'), ('24', 'sabaq_para', 'good')) as made (n, kind, how)
join public.students s on right(s.id::text, 2) = made.n
join public.next_portions n on n.student_id = s.id and n.kind::text = made.kind and n.slot = 1;
-- This parent has one child, Yusuf, and has read everything, so that the record itself is on top.
insert into public.announcement_reads (announcement_id, profile_id) select id, '00000000-0000-4000-8000-000000000102' from public.announcements on conflict do nothing;
