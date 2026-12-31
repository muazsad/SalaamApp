-- Section 10: saving a recitation, what is next, juz tests and mistake counts.
begin;
\ir helpers.psql
select plan(49);

-- Fixed names for today's sabaq and for the calls below.
create function pg_temp.save(kind public.recitation_kind, portion jsonb, day date default private.school_today(),
  result public.recitation_result default 'good', mistakes integer default null, next jsonb default null,
  slot integer default 1)
returns uuid language sql as $$
  select public.save_recitation(pg_temp.id('yusuf'), day, kind, slot::smallint, portion,
    mistakes::smallint, result, null, next);
$$;

select pg_temp.sign_in('teacher_a');

-- "Saving twice corrects the record and does not duplicate it. Leaving p_next empty keeps the old
-- next portion."
select is(
  pg_temp.save('sabaq', '{"start_surah": 4, "start_ayah": 75, "end_surah": 4, "end_ayah": 80, "lines": 12}',
    result => 'fail', mistakes => 9),
  (select id from public.recitations where student_id = pg_temp.id('yusuf') and kind = 'sabaq'),
  'saving the same lesson again keeps the same record');
select is((select count(*) from public.recitations where student_id = pg_temp.id('yusuf')), 1::bigint,
  'saving the same lesson again does not duplicate it');
select results_eq($$
  select end_ayah::integer, lines::integer, result::text, note from public.recitations
  where student_id = pg_temp.id('yusuf')
$$, $$ values (80, 12, 'fail', null::text) $$, 'saving again replaces the portion, the result and the note');
select is((select mistakes from public.recitation_mistakes m join public.recitations r on r.id = m.recitation_id
  where r.student_id = pg_temp.id('yusuf')), 9::smallint, 'saving again replaces the mistake count');
select is((select recorded_by from public.recitations where student_id = pg_temp.id('yusuf')),
  pg_temp.id('teacher_a'), 'the record says who saved it');
select results_eq($$
  select start_surah::integer, start_ayah::integer from public.next_portions
  where student_id = pg_temp.id('yusuf') and kind = 'sabaq'
$$, $$ values (4, 77) $$, 'leaving p_next empty keeps the old next portion');
select pg_temp.save('sabaq', '{"start_surah": 4, "start_ayah": 75, "end_surah": 4, "end_ayah": 80, "lines": 12}',
  next => '{"start_surah": 4, "start_ayah": 81}');
select results_eq($$
  select start_surah::integer, start_ayah::integer from public.next_portions
  where student_id = pg_temp.id('yusuf') and kind = 'sabaq'
$$, $$ values (4, 81) $$, 'giving p_next replaces the next portion');

-- Stopping inside the last ayah is kept, and goes again when the record is corrected.
select pg_temp.save('sabaq', '{"start_surah": 4, "start_ayah": 75, "end_surah": 4, "end_ayah": 80, "ends_partway": true, "lines": 11}');
select is((select ends_partway from public.recitations where student_id = pg_temp.id('yusuf') and kind = 'sabaq'), true,
  'stopping inside the last ayah is saved');
select pg_temp.save('sabaq', '{"start_surah": 4, "start_ayah": 75, "end_surah": 4, "end_ayah": 80, "lines": 12}');
select is((select ends_partway from public.recitations where student_id = pg_temp.id('yusuf') and kind = 'sabaq'), false,
  'a corrected record no longer stops inside the last ayah');

-- The daily record waits until 15 minutes after the last change (section 5), so a correction has to count.
select pg_temp.be_owner();
update public.recitations set updated_at = now() - interval '1 hour' where student_id = pg_temp.id('yusuf');
select pg_temp.sign_in('teacher_a');
select pg_temp.save('sabaq', '{"start_surah": 4, "start_ayah": 75, "end_surah": 4, "end_ayah": 80, "lines": 12}');
select is((select updated_at from public.recitations where student_id = pg_temp.id('yusuf') and kind = 'sabaq'), now(),
  'correcting a record says when it was changed');

-- "Saving without a mistake count stores no count, and removes an earlier one."
select is((select count(*) from public.recitation_mistakes m join public.recitations r on r.id = m.recitation_id
  where r.student_id = pg_temp.id('yusuf')), 0::bigint,
  'saving again without a count removes the earlier count');
select pg_temp.save('sabaq_para', '{"juz": 5, "page_from": 82, "page_to": 89}');
select is((select count(*) from public.recitation_mistakes m join public.recitations r on r.id = m.recitation_id
  where r.student_id = pg_temp.id('yusuf')), 0::bigint, 'a lesson that was not counted stores no count');
select pg_temp.save('sabaq_para', '{"juz": 5, "page_from": 82, "page_to": 89}', mistakes => 0);
select is((select mistakes from public.recitation_mistakes m join public.recitations r on r.id = m.recitation_id
  where r.student_id = pg_temp.id('yusuf')), 0::smallint, 'a count of zero is stored as zero');

-- Two dhors on one day are two records.
select pg_temp.save('dhor', '{"juz": 2, "quarters": [1, 2]}', slot => 1);
select pg_temp.save('dhor', '{"juz": 3, "quarters": [1, 2, 3, 4]}', slot => 2);
select is((select count(*) from public.recitations where student_id = pg_temp.id('yusuf') and kind = 'dhor'),
  2::bigint, 'a second dhor is kept beside the first');

-- "These are refused: a future date, a dhor without quarters, a fifth quarter, and a last page before
-- the first page."
select throws_ok($$
  select pg_temp.save('dhor', '{"juz": 2, "quarters": [1]}', private.school_today() + 1)
$$, 'P0001', 'A recitation cannot be dated in the future.', 'refused: a future date');
select throws_ok($$ select pg_temp.save('dhor', '{"juz": 2}') $$, '23514',
  'new row for relation "recitations" violates check constraint "portion_fits_kind"',
  'refused: a dhor without quarters');
select throws_ok($$ select pg_temp.save('dhor', '{"juz": 2, "quarters": []}') $$, '23514', null,
  'refused: a dhor with an empty list of quarters');
select throws_ok($$ select pg_temp.save('dhor', '{"juz": 2, "quarters": [5]}') $$, '23514',
  'new row for relation "recitations" violates check constraint "portion_fits_kind"',
  'refused: a fifth quarter');
select throws_ok($$ select pg_temp.save('juz_test', '{"juz": 2, "quarters": [1, 2, 3, 4, 5]}') $$, '23514', null,
  'refused: a fifth quarter in a juz test');
select throws_ok($$ select pg_temp.save('sabaq_para', '{"juz": 5, "page_from": 89, "page_to": 82}') $$, '23514',
  'new row for relation "recitations" violates check constraint "portion_fits_kind"',
  'refused: a last page before the first page');
select throws_ok($$ select pg_temp.save('sabaq_para', '{"juz": 5, "page_from": 82}') $$, '23514', null,
  'refused: sabaq para without a last page');
select throws_ok($$ select pg_temp.save('sabaq', '{"start_surah": 4, "start_ayah": 75, "lines": 6}') $$, '23514', null,
  'refused: a sabaq without a last ayah');
select throws_ok($$
  select pg_temp.save('sabaq_para', '{"juz": 5, "page_from": 82, "page_to": 89}', slot => 2)
$$, '23514', null, 'refused: a second sabaq para');
select results_eq($$
  select kind::text, slot::integer from public.recitations where student_id = pg_temp.id('yusuf') order by 1, 2
$$, $$ values ('dhor', 1), ('dhor', 2), ('sabaq', 1), ('sabaq_para', 1) $$,
  'nothing that was refused left a record behind');

-- A past day can be filled in without touching what is next.
select lives_ok($$
  select pg_temp.save('sabaq', '{"start_surah": 4, "start_ayah": 70, "end_surah": 4, "end_ayah": 74, "lines": 8}',
    private.school_today() - 1)
$$, 'a past day can be filled in');
select is((select start_ayah from public.next_portions where student_id = pg_temp.id('yusuf') and kind = 'sabaq'),
  81::smallint, 'filling in a past day keeps what is next');

-- Reciting marks the student as present, and never overrides an absence (section 5).
select is((select status::text from public.attendance
  where student_id = pg_temp.id('yusuf') and day = private.school_today() - 1), 'present',
  'reciting marks the student as present that day');
insert into public.attendance (student_id, day, status)
values (pg_temp.id('yusuf'), private.school_today() - 2, 'absent');
select pg_temp.save('dhor', '{"juz": 2, "quarters": [1]}', private.school_today() - 2);
select is((select status::text from public.attendance
  where student_id = pg_temp.id('yusuf') and day = private.school_today() - 2), 'absent',
  'reciting leaves an absence that was already marked');

-- "Taking a juz test clears its booking. A Fail books it again."
insert into public.next_portions (student_id, kind, juz, quarters, due_on) values
  (pg_temp.id('yusuf'),  'juz_test', 2, '{1,2,3,4}', private.school_today()),
  (pg_temp.id('maryam'), 'juz_test', 2, '{1,2,3,4}', private.school_today());
select pg_temp.save('juz_test', '{"juz": 2, "quarters": [1, 2, 3, 4]}');
select is((select count(*) from public.next_portions
  where student_id = pg_temp.id('yusuf') and kind = 'juz_test'), 0::bigint,
  'taking a juz test clears its booking');
select is((select count(*) from public.next_portions
  where student_id = pg_temp.id('maryam') and kind = 'juz_test'), 1::bigint,
  'taking a juz test leaves another student''s booking alone');
select is((select count(*) from public.next_portions
  where student_id = pg_temp.id('yusuf') and kind = 'sabaq'), 1::bigint,
  'taking a juz test leaves the next sabaq alone');
insert into public.next_portions (student_id, kind, juz, quarters, due_on)
values (pg_temp.id('yusuf'), 'juz_test', 2, '{1,2,3,4}', private.school_today());
select pg_temp.save('juz_test', '{"juz": 2, "quarters": [1, 2, 3, 4]}', result => 'fail',
  next => jsonb_build_object('juz', 2, 'quarters', '[1, 2, 3, 4]'::jsonb, 'is_repeat', true,
    'due_on', private.school_today() + 7));
select results_eq($$
  select juz::integer, is_repeat, due_on from public.next_portions
  where student_id = pg_temp.id('yusuf') and kind = 'juz_test'
$$, $$ values (2, true, private.school_today() + 7) $$, 'a Fail books the juz test again, for the new date');
select pg_temp.save('juz_test', '{"juz": 2, "quarters": [1, 2, 3, 4]}', result => 'fail',
  next => jsonb_build_object('juz', 2, 'quarters', '[1, 2, 3, 4]'::jsonb, 'is_repeat', true,
    'due_on', private.school_today() + 9));
select is((select due_on from public.next_portions where student_id = pg_temp.id('yusuf') and kind = 'juz_test'),
  private.school_today() + 9, 'saving the Fail again with another date moves the booking');
insert into public.next_portions (student_id, kind, juz, quarters) values (pg_temp.id('maryam'), 'dhor', 1, '{1}');
select public.save_recitation(pg_temp.id('maryam'), private.school_today(), 'dhor', 1::smallint, '{"juz": 1, "quarters": [1]}',
  null, 'good', null, '{"juz": 2, "quarters": [3, 4]}');
select results_eq($$
  select juz::integer, quarters::integer[] from public.next_portions where student_id = pg_temp.id('maryam') and kind = 'dhor'
$$, $$ values (2, '{3,4}'::integer[]) $$, 'the next dhor that was set already is replaced as a whole');
update public.next_portions set due_on = private.school_today() + 7 where student_id = pg_temp.id('yusuf') and kind = 'juz_test';

-- "Saving one for a past day leaves an upcoming booking alone." The booking from the Fail above is due
-- in seven days.
create function pg_temp.booked_for() returns date language sql as $$
  select due_on from public.next_portions where student_id = pg_temp.id('yusuf') and kind = 'juz_test';
$$;
select pg_temp.save('juz_test', '{"juz": 1, "quarters": [1, 2, 3, 4]}', private.school_today() - 14);
select is(pg_temp.booked_for(), private.school_today() + 7, 'filling in a past juz test keeps the upcoming booking');
select pg_temp.save('juz_test', '{"juz": 1, "quarters": [1, 2, 3, 4]}', private.school_today() - 14, result => 'fail');
select is(pg_temp.booked_for(), private.school_today() + 7, 'correcting a past juz test keeps the upcoming booking');
update public.next_portions set due_on = null where student_id = pg_temp.id('yusuf') and kind = 'juz_test';
select pg_temp.save('juz_test', '{"juz": 1, "quarters": [1, 2, 3, 4]}', private.school_today() - 14);
select is((select count(*) from public.next_portions where student_id = pg_temp.id('yusuf') and kind = 'juz_test'),
  1::bigint, 'filling in a past juz test keeps a booking that has no date yet');
-- A booked test that was taken, but only saved the day after.
update public.next_portions set due_on = private.school_today() - 1
where student_id = pg_temp.id('yusuf') and kind = 'juz_test';
select pg_temp.save('juz_test', '{"juz": 2, "quarters": [1, 2, 3, 4]}', private.school_today() - 1);
select is((select count(*) from public.next_portions where student_id = pg_temp.id('yusuf') and kind = 'juz_test'),
  0::bigint, 'filling in the booked juz test itself, a day late, clears its booking');
-- A booked test that was taken early.
insert into public.next_portions (student_id, kind, juz, quarters, due_on)
values (pg_temp.id('yusuf'), 'juz_test', 2, '{1,2,3,4}', private.school_today() + 7);
select pg_temp.save('juz_test', '{"juz": 2, "quarters": [1, 2, 3, 4]}');
select is((select count(*) from public.next_portions where student_id = pg_temp.id('yusuf') and kind = 'juz_test'),
  0::bigint, 'taking a juz test today clears a booking for a later day');

-- One call does everything or nothing.
select throws_ok($$
  select pg_temp.save('dhor', '{"juz": 4, "quarters": [1]}', private.school_today() - 3,
    next => '{"juz": 31, "quarters": [1]}')
$$, '23514', null, 'a next portion that cannot be right is refused');
select is((select count(*) from public.recitations
  where student_id = pg_temp.id('yusuf') and day = private.school_today() - 3), 0::bigint,
  'when the next portion is refused, the recitation is not saved either');
select is((select count(*) from public.attendance
  where student_id = pg_temp.id('yusuf') and day = private.school_today() - 3), 0::bigint,
  'when the next portion is refused, attendance is not saved either');

-- Notes.
select throws_ok($$
  select public.save_recitation(pg_temp.id('yusuf'), private.school_today(), 'dhor', 1::smallint,
    '{"juz": 2, "quarters": [1]}', null, 'good', repeat('a', 501))
$$, '23514', null, 'refused: a note of more than 500 characters');
select public.save_recitation(pg_temp.id('yusuf'), private.school_today(), 'dhor', 1::smallint,
  '{"juz": 2, "quarters": [1]}', null, 'good', '   ');
select is((select note from public.recitations
  where student_id = pg_temp.id('yusuf') and day = private.school_today() and kind = 'dhor' and slot = 1), null,
  'an empty note is stored as no note');

-- "Today" is the school's, not the server's. These two zones are 26 hours apart, so they are never
-- on the same date.
select pg_temp.be_owner();
update public.school_settings set time_zone = 'Pacific/Kiritimati';
select is(private.school_today(), (now() at time zone 'Pacific/Kiritimati')::date, 'today follows the school''s time zone');
create temporary table tomorrow_in_midway as select private.school_today() as day;
grant select on tomorrow_in_midway to authenticated;
update public.school_settings set time_zone = 'Pacific/Midway';
select is(private.school_today(), (now() at time zone 'Pacific/Midway')::date, 'today changes when the time zone changes');
select pg_temp.sign_in('teacher_a');
select throws_ok($$
  select pg_temp.save('dhor', '{"juz": 2, "quarters": [1]}', (select day from tomorrow_in_midway))
$$, 'P0001', 'A recitation cannot be dated in the future.',
  'a day that has only begun elsewhere in the world is still the future');

-- Deleting a recitation takes its mistake count with it.
select pg_temp.be_owner();
update public.school_settings set time_zone = 'America/New_York';
select pg_temp.sign_in('teacher_a');
select is(pg_temp.rows_changed($$
  delete from public.recitations where student_id = pg_temp.id('yusuf') and kind = 'sabaq_para'
$$), 1, 'a teacher can delete a recitation');
select pg_temp.be_owner();
select is((select count(*) from public.recitation_mistakes m join public.recitations r on r.id = m.recitation_id
  where r.student_id = pg_temp.id('yusuf')), 0::bigint, 'deleting a recitation deletes its mistake count');

select * from finish();
rollback;
