-- Section 10 and section 5: absence notices for admins, alerts for parents, and corrections.
-- The clock stands still inside a test, so times can be compared exactly.
begin;
\ir helpers.psql
select plan(39);

-- For looking at the queue as the owner.
create temporary view yusuf_messages as
  select * from public.messages where student_id = pg_temp.id('yusuf');

-- The teacher saves attendance the way the app does: a second save corrects the first.
create function pg_temp.mark(student text, new_status public.attendance_status,
  on_day date default private.school_today()) returns void
language sql as $$
  insert into public.attendance (student_id, day, status) values (pg_temp.id(student), on_day, new_status)
  on conflict (student_id, day) do update set status = excluded.status, marked_at = now();
$$;
create function pg_temp.queued(which public.message_kind, student text default 'yusuf') returns bigint
language sql security definer as $$
  select count(*) from public.messages where kind = which and student_id = pg_temp.id(student);
$$;
-- What the sender does: picks up what is due, and marks it as sent once Expo accepts it.
create function pg_temp.pick_up(which public.message_kind) returns void
language sql security definer as $$
  update public.messages set send_after = now() where kind = which and send_after > now()
    and send_after <> 'infinity' and student_id = pg_temp.id('yusuf');
  select public.claim_due_messages(100000);
$$;
create function pg_temp.accept(which public.message_kind) returns void
language sql security definer as $$
  update public.messages set sent_at = now() where kind = which and attempts > 0 and sent_at is null
    and student_id = pg_temp.id('yusuf');
$$;
create function pg_temp.start_again() returns void
language sql security definer as $$
  delete from public.attendance where student_id = pg_temp.id('yusuf');
  delete from public.messages where student_id = pg_temp.id('yusuf');
$$;
-- The sender's own right to claim is tested in 06_sender.sql.

select pg_temp.sign_in('teacher_a');
select pg_temp.start_again();

-- "Marking absent queues a notice for each active admin and, after the school's wait, one alert per
-- parent."
select pg_temp.mark('yusuf', 'absent');
select pg_temp.be_owner();
select set_eq($$ select profile_id from yusuf_messages where kind = 'absence_review' $$,
  $$ select profile_id from public.staff where is_admin and is_active $$,
  'absent: every active admin gets one notice, and nobody else does');
select ok(exists (select 1 from yusuf_messages where kind = 'absence_review' and profile_id = pg_temp.id('admin'))
  and exists (select 1 from yusuf_messages where kind = 'absence_review' and profile_id = pg_temp.id('second_admin')),
  'absent: both test admins are among them');
select is((select array_agg(distinct send_after) from yusuf_messages where kind = 'absence_review'),
  array[now() + interval '2 minutes'], 'absent: admins are told after two minutes');
select set_eq($$ select profile_id from yusuf_messages where kind = 'absence' $$,
  $$ values (pg_temp.id('mother')), (pg_temp.id('father')) $$, 'absent: each parent gets an alert');
select is(pg_temp.queued('absence'), 2::bigint, 'absent: one alert per parent');
select is((select array_agg(distinct send_after) from yusuf_messages where kind = 'absence'),
  array[now() + interval '45 minutes'], 'absent: parents are told after the wait in school settings');
select is((select array_agg(distinct title) from yusuf_messages where kind = 'absence'),
  array['Yusuf is absent today'], 'absent: the alert names the student');
select pg_temp.sign_in('teacher_a');
select is(pg_temp.queued('absence', 'maryam'), 0::bigint, 'absent: other students'' parents get nothing');

-- "Saving twice or filling in a past day adds none."
select pg_temp.mark('yusuf', 'absent');
select is(pg_temp.queued('absence'), 2::bigint, 'saving absent twice adds no alert');
select is(pg_temp.queued('absence_review'), (select count(*) from public.staff where is_admin and is_active),
  'saving absent twice adds no notice for admins');

-- "Undoing it in time removes both."
select pg_temp.mark('yusuf', 'present');
select is(pg_temp.queued('absence'), 0::bigint, 'undone in time: the parents'' alerts are gone');
select is(pg_temp.queued('absence_review'), 0::bigint, 'undone in time: the admins'' notices are gone');
select is(pg_temp.queued('absence_correction'), 0::bigint, 'undone in time: there is nothing to correct');

select pg_temp.start_again();
select pg_temp.mark('yusuf', 'absent', private.school_today() - 1);
select is((select pg_temp.queued('absence') + pg_temp.queued('absence_review')), 0::bigint,
  'filling in a past absence queues nothing');
select pg_temp.mark('yusuf', 'late', private.school_today() - 1);
select is(pg_temp.queued('absence_correction'), 0::bigint, 'correcting a past absence queues nothing');

-- A recitation never cancels an absence (section 5).
select pg_temp.start_again();
select pg_temp.mark('yusuf', 'absent');
select pg_temp.save_sabaq('yusuf', null);
select is(pg_temp.queued('absence'), 2::bigint, 'recording a recitation does not cancel the alert');

-- "A late arrival after the alert sends a follow-up."
select pg_temp.pick_up('absence');
select pg_temp.accept('absence');
select pg_temp.mark('yusuf', 'late');
select is(pg_temp.queued('absence_correction'), 2::bigint, 'late after the alert: each parent gets a follow-up');
select pg_temp.be_owner();
select is((select array_agg(distinct title || '. ' || body) from yusuf_messages where kind = 'absence_correction'),
  array['Yusuf is at school. Arrived late today.'], 'late after the alert: the follow-up says so');
select ok((select bool_and(send_after <= now()) from yusuf_messages where kind = 'absence_correction'),
  'late after the alert: the follow-up goes out at once');
select pg_temp.sign_in('teacher_a');
select is(pg_temp.queued('absence_review'), 0::bigint, 'late after the alert: admins have nothing left to check');
select pg_temp.mark('yusuf', 'late');
select is(pg_temp.queued('absence_correction'), 2::bigint, 'saving late twice adds no follow-up');

-- "Marking absent again after a correction alerts parents again." This time after two minutes.
select pg_temp.pick_up('absence_correction');
select pg_temp.accept('absence_correction');
select pg_temp.mark('yusuf', 'absent');
select pg_temp.be_owner();
select results_eq($$
  select send_after, sent_at, attempts::integer from yusuf_messages where kind = 'absence'
$$, $$ values (now() + interval '2 minutes', null::timestamptz, 0), (now() + interval '2 minutes', null, 0) $$,
  'absent again after a correction: each parent is alerted again, after two minutes');
select is((select count(*) from yusuf_messages where kind = 'absence_review'),
  (select count(*) from public.staff where is_admin and is_active),
  'absent again after a correction: admins are told again');
select pg_temp.sign_in('teacher_a');
-- And that alert can be corrected in its turn.
select pg_temp.pick_up('absence');
select pg_temp.accept('absence');
select pg_temp.mark('yusuf', 'present');
select is(pg_temp.queued('absence_correction'), 2::bigint, 'the second alert can be corrected as well');
select pg_temp.be_owner();
select is((select array_agg(distinct body) from yusuf_messages where kind = 'absence_correction'),
  array['The earlier absence message was a mistake.'], 'present after the alert: the follow-up says it was a mistake');

-- A correction that nobody has seen can simply go: the last thing parents heard is still true.
select pg_temp.sign_in('teacher_a');
select pg_temp.mark('yusuf', 'absent');
select is(pg_temp.queued('absence_correction'), 0::bigint, 'absent again before the correction went out: it is dropped');
select pg_temp.be_owner();
select ok((select bool_and(sent_at is not null) from yusuf_messages where kind = 'absence'),
  'absent again before the correction went out: parents are not told a second time');

-- "Undoing an alert while it is being sent still sends the correction, and never sends the alert
-- afterwards." Being sent: picked up, but not yet marked as sent.
select pg_temp.sign_in('teacher_a');
select pg_temp.start_again();
select pg_temp.mark('yusuf', 'absent');
select pg_temp.pick_up('absence');
select pg_temp.mark('yusuf', 'present');
select is(pg_temp.queued('absence_correction'), 2::bigint, 'undone while being sent: the correction is queued');
select pg_temp.be_owner();
select is((select array_agg(distinct send_after) from yusuf_messages where kind = 'absence'),
  array['infinity'::timestamptz], 'undone while being sent: the alert is never tried again');
select pg_temp.be_server();
select is_empty($$ select id from public.claim_due_messages(100000) where kind = 'absence' $$,
  'undone while being sent: the sender does not get the alert again');
select pg_temp.sign_in('teacher_a');
select pg_temp.mark('yusuf', 'absent');
select pg_temp.be_owner();
select results_eq($$
  select send_after, attempts::integer from yusuf_messages where kind = 'absence'
$$, $$ values (now() + interval '2 minutes', 0), (now() + interval '2 minutes', 0) $$,
  'absent again after a stopped alert: parents are alerted after all');

-- "Excused sends nothing."
select pg_temp.sign_in('teacher_a');
select pg_temp.start_again();
select pg_temp.mark('yusuf', 'excused');
select pg_temp.be_owner();
select is((select count(*) from yusuf_messages), 0::bigint, 'excused: nothing is queued');
select pg_temp.sign_in('teacher_a');
select pg_temp.mark('yusuf', 'absent');
select pg_temp.mark('yusuf', 'excused');
select pg_temp.be_owner();
select is((select count(*) from yusuf_messages), 0::bigint, 'absent, then excused in time: the alert is stopped');
select pg_temp.sign_in('teacher_a');
select pg_temp.mark('yusuf', 'absent');
select pg_temp.pick_up('absence');
select pg_temp.mark('yusuf', 'excused');
select is(pg_temp.queued('absence_correction'), 0::bigint,
  'excused while the alert is being sent: no message says the student is at school');
select pg_temp.be_owner();
select is((select array_agg(distinct send_after) from yusuf_messages where kind = 'absence'),
  array['infinity'::timestamptz], 'excused while the alert is being sent: the alert is never tried again');
select pg_temp.sign_in('teacher_a');
select pg_temp.mark('yusuf', 'absent');
select pg_temp.be_owner();
select is((select array_agg(distinct send_after) from yusuf_messages where kind = 'absence'),
  array[now() + interval '2 minutes'], 'absent again after an excused alert was stopped: parents are alerted after all');

-- Late and present send nothing by themselves.
select pg_temp.sign_in('teacher_a');
select pg_temp.start_again();
select pg_temp.mark('yusuf', 'late');
select pg_temp.mark('yusuf', 'present');
select pg_temp.be_owner();
select is((select count(*) from yusuf_messages), 0::bigint, 'late or present without an alert queues nothing');

-- A student without parents in the app still reaches the admins.
delete from public.guardians where student_id = pg_temp.id('yusuf');
select pg_temp.sign_in('teacher_a');
select pg_temp.start_again();
select pg_temp.mark('yusuf', 'absent');
select is(pg_temp.queued('absence'), 0::bigint, 'no parent to alert: no alert is queued');
select is(pg_temp.queued('absence_review'), (select count(*) from public.staff where is_admin and is_active),
  'no parent to alert: admins are still told');

select * from finish();
rollback;
