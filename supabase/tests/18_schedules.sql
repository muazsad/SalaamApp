-- Schedules (section 17 of the spec, migration 0013): who comes on which day and when, and what else goes by it.
begin;
\ir helpers.psql
select plan(63);

select pg_temp.be_owner();
update public.school_settings set school_days = '{1,2,3,4,6}', starts_at = '08:00';
delete from public.school_breaks;
insert into public.students (id, full_name, class_id) values (pg_temp.id('bilal'), 'Bilal', pg_temp.id('class_a'));
insert into public.schedules (id, name, days, starts_at) values
  (pg_temp.id('quran'), 'Test Quran only', '{1,2}', '11:00'),
  (pg_temp.id('early'), 'Test Early', '{2,5}', '07:00');

create function pg_temp.try(command text) returns text language plpgsql as $$
begin
  execute command;
  return 'fine';
exception when others then
  return sqlstate;
end $$;
create function pg_temp.try_as(name text, command text) returns text language plpgsql as $$
begin
  perform pg_temp.sign_in(name);
  return pg_temp.try(command);
end $$;
create function pg_temp.on_schedule(student text, schedule text) returns void language sql security definer as $$
  update public.students set schedule_id = case when schedule is not null then pg_temp.id(schedule) end where id = pg_temp.id(student);
$$;

/** "Bilal later 11:00, Maryam now 08:00" for class A, on a day of the first week of 2024, which began on a Monday. */
create function pg_temp.comes(weekday integer, clock time, is_today boolean default true, which text default 'class_a') returns text language sql as $$
  select string_agg(format('%s %s %s', s.full_name, w.comes, to_char(w.starts_at, 'HH24:MI')), ', ' order by s.full_name)
  from private.who_comes(pg_temp.id(which), '2023-12-31'::date + weekday, case when is_today then '2023-12-31'::date + weekday else '2024-02-01' end, clock) as w
  join public.students s on s.id = w.student_id;
$$;

-- Who comes when -----------------------------------------------------------------
select is(pg_temp.comes(1, '06:00'), 'Bilal now 08:00, Maryam now 08:00, Yusuf now 08:00', 'without schedules, everyone comes when the school starts, and attendance can be taken before');
select is(pg_temp.comes(5, '09:00'), 'Bilal now 08:00, Maryam now 08:00, Yusuf now 08:00', 'on a day without school a class can meet all the same');
select pg_temp.on_schedule('bilal', 'quran');
select is(pg_temp.comes(1, '08:00'), 'Bilal later 11:00, Maryam now 08:00, Yusuf now 08:00', 'one who starts later is not expected yet');
select is(pg_temp.comes(1, '10:29:59'), 'Bilal later 11:00, Maryam now 08:00, Yusuf now 08:00', 'up to half an hour before');
select is(pg_temp.comes(1, '10:30'), 'Bilal now 11:00, Maryam now 08:00, Yusuf now 08:00', 'and from then on is');
select is(pg_temp.comes(1, '23:50'), 'Bilal now 11:00, Maryam now 08:00, Yusuf now 08:00', 'until the end of the day');
select is(pg_temp.comes(1, '08:00', false), 'Bilal now 11:00, Maryam now 08:00, Yusuf now 08:00', 'on another day than today the clock does not matter');
select is(pg_temp.comes(3, '12:00'), 'Bilal not_today 11:00, Maryam now 08:00, Yusuf now 08:00', 'on the other days of the week they do not come');
select is(pg_temp.comes(3, '12:00', false), 'Bilal not_today 11:00, Maryam now 08:00, Yusuf now 08:00', 'also on an earlier day');
select pg_temp.on_schedule('yusuf', 'early');
select is(pg_temp.comes(2, '06:50'), 'Bilal later 11:00, Maryam later 08:00, Yusuf now 07:00', 'the first ones are expected, whatever the time');
select is(pg_temp.comes(1, '06:50'), 'Bilal later 11:00, Maryam now 08:00, Yusuf not_today 07:00', 'and the first ones are those who come that day');
select is(pg_temp.comes(5, '09:00'), 'Bilal now 11:00, Maryam now 08:00, Yusuf now 07:00', 'a day on which the school is closed is nobody''s, also when a schedule has it');
select pg_temp.on_schedule(name, 'quran') from unnest(array['yusuf', 'maryam']) as name;
select is(pg_temp.comes(1, '08:00'), 'Bilal now 11:00, Maryam now 11:00, Yusuf now 11:00', 'a class that all starts later has nobody to wait for');
select is(pg_temp.comes(3, '08:00'), 'Bilal now 11:00, Maryam now 11:00, Yusuf now 11:00', 'and a class of which nobody comes can meet all the same');
update public.students set left_on = '2024-01-02' where id = pg_temp.id('bilal');
select is(pg_temp.comes(1, '12:00', false), 'Bilal now 11:00, Maryam now 11:00, Yusuf now 11:00', 'someone who leaves is there up to the day before');
select is(pg_temp.comes(2, '12:00', false), 'Maryam now 11:00, Yusuf now 11:00', 'and not from then on');
update public.students set left_on = null where id = pg_temp.id('bilal');
delete from public.times_away;
select pg_temp.on_schedule(name, null) from unnest(array['yusuf', 'maryam']) as name;

-- Who may ask
select pg_temp.sign_in('teacher_a');
select is(pg_temp.comes(1, '08:00'), 'Bilal later 11:00, Maryam now 08:00, Yusuf now 08:00', 'a teacher asks about their own class');
select is((select count(*) from public.who_comes(pg_temp.id('class_a'), private.school_today())), 3::bigint, 'and the app asks by the school''s own clock');
select is((select count(*) from public.who_comes(pg_temp.id('class_b'), private.school_today())), 1::bigint, 'of another class they only see their own child');
select pg_temp.sign_in('teacher_b');
select is((select count(*) from public.who_comes(pg_temp.id('class_a'), private.school_today())), 0::bigint, 'and otherwise nobody');
select pg_temp.sign_out();
select is(pg_temp.try('select * from public.who_comes(gen_random_uuid(), current_date)'), '42501', 'signed out, nobody asks');

-- The admin's summary ---------------------------------------------------------------
-- The schedules are made so that they hold whatever the time and the day of the week is now.
select pg_temp.be_owner();
update public.school_settings set school_days = '{1,2,3,4,5,6,7}';
delete from public.recitations where day = private.school_today();
delete from public.attendance where day = private.school_today();
insert into public.student_setup (student_id, lines_per_page, current_juz) values (pg_temp.id('bilal'), 15, 1);
update public.schedules set days = array[extract(isodow from private.school_today())::integer % 7 + 1]::smallint[] where id = pg_temp.id('quran');
create function pg_temp.told() returns text language plpgsql as $$
declare
  answer text;
begin
  perform pg_temp.sign_in('admin');
  select format('%s, %s', p.no_attendance, array_to_string(p.no_lesson, ' ')) into answer from public.class_progress() p where p.class_id = pg_temp.id('class_a');
  perform pg_temp.be_owner();
  return answer;
end $$;
select is(pg_temp.told(), '2, Maryam Yusuf', 'nobody waits for a student who does not come today');
insert into public.attendance (student_id, day, status) values (pg_temp.id('bilal'), private.school_today(), 'late');
select is(pg_temp.told(), '2, Bilal Maryam Yusuf', 'unless they came all the same');
update public.attendance set status = 'absent' where student_id = pg_temp.id('bilal') and day = private.school_today();
select is(pg_temp.told(), '2, Maryam Yusuf', 'and not as absent');
insert into public.attendance (student_id, day, status) select pg_temp.id(name), private.school_today(), 'absent' from unnest(array['yusuf', 'maryam']) as name;
delete from public.attendance where student_id = pg_temp.id('bilal') and day = private.school_today();
select is(pg_temp.told(), '0, ', 'then the class is done');
update public.schedules set days = array[extract(isodow from private.school_today())]::smallint[] where id = pg_temp.id('quran');
update public.school_settings set starts_at = '00:00';
update public.schedules set starts_at = '00:00' where id = pg_temp.id('quran');
select is(pg_temp.told(), '1, Bilal', 'on a day on which they do come it waits for them too');
delete from public.attendance where day = private.school_today();
select pg_temp.on_schedule(name, 'quran') from unnest(array['yusuf', 'maryam']) as name;
select is(pg_temp.told(), '3, Bilal Maryam Yusuf', 'and for a class that all comes on this day');
update public.schedules set days = array[extract(isodow from private.school_today())::integer % 7 + 1]::smallint[] where id = pg_temp.id('quran');
select is(pg_temp.told(), '0, ', 'a class of which nobody comes today has nothing to enter');
select is((select string_agg(distinct comes, ' ') from private.who_comes(pg_temp.id('class_a'), private.school_today(), private.school_today(), '12:00')), 'now', 'although its teacher can take attendance');
insert into public.attendance (student_id, day, status) values (pg_temp.id('yusuf'), private.school_today(), 'present');
select is(pg_temp.told(), '0, Yusuf', 'and who did come still needs a lesson');
select pg_temp.on_schedule(name, null) from unnest(array['yusuf', 'maryam']) as name;
update public.schedules set days = array[extract(isodow from private.school_today())]::smallint[] where id = pg_temp.id('quran');
delete from public.earlier_days;

-- The early warnings -------------------------------------------------------------------
-- Bilal comes on one day of the week, and was added long ago without any sabaq.
update public.students set created_at = now() - interval '50 days' where id = pg_temp.id('bilal');
create function pg_temp.without_sabaq() returns integer language plpgsql as $$
declare
  answer integer;
begin
  perform pg_temp.sign_in('admin');
  select w.no_sabaq into answer from public.early_warnings() w where w.student_id = pg_temp.id('bilal');
  perform pg_temp.be_owner();
  return answer;
end $$;
select is(pg_temp.without_sabaq(), 7, 'of 49 days, the 7 on which the student comes count');
update public.students set created_at = now() - interval '48 days' where id = pg_temp.id('bilal');
select is(pg_temp.without_sabaq(), null, 'six are not enough');
select pg_temp.on_schedule('bilal', null);
select is(pg_temp.without_sabaq(), null, 'someone who comes every day from now on is not late at once');
update public.earlier_days set until = private.school_today() - 3;
select is(pg_temp.without_sabaq(), 9, 'the days before go by the old schedule: 6 of them, and then each of the 3 since');
delete from public.earlier_days;
select is(pg_temp.without_sabaq(), 47, 'without a schedule every school day counts');
insert into public.times_away values (pg_temp.id('bilal'), private.school_today() - 48, private.school_today() - 20);
select is(pg_temp.without_sabaq(), 20, 'and not the days away');
select pg_temp.on_schedule('bilal', 'quran');
delete from public.earlier_days;
select is(pg_temp.without_sabaq(), null, 'with a schedule neither');
create function pg_temp.days(back integer[]) returns text language sql as $$
  select string_agg((private.school_today() - d)::text, ' ') from unnest(private.days_of(pg_temp.id('bilal'), array(select private.school_today() - n from unnest(back) as n))) as d;
$$;
create function pg_temp.earlier() returns text language sql as $$
  select string_agg(format('%s until %s', e.days, private.school_today() - e.until), ', ' order by e.until) from public.earlier_days e where e.student_id = pg_temp.id('bilal');
$$;
update public.schedules set name = 'Test Quran', days = '{1}', starts_at = '11:30' where id = pg_temp.id('quran');
update public.schedules set days = '{1,2,3}' where id = pg_temp.id('quran');
select is(pg_temp.earlier(), format('{%s} until 0', extract(isodow from private.school_today())), 'another day on a schedule counts from today, by what it was this morning');
select is((select count(*) from public.earlier_days where student_id <> pg_temp.id('bilal')), 0::bigint, 'only for the students on it');
update public.schedules set days = array[extract(isodow from private.school_today() - 1)]::smallint[] where id = pg_temp.id('quran');  -- none of the days below
delete from public.earlier_days;
insert into public.earlier_days values (pg_temp.id('bilal'), private.school_today() - 10, null);
select is(pg_temp.days('{12,11,10,9}'), '11 12', 'someone who came every day before, and then never on these days');
insert into public.earlier_days values (pg_temp.id('bilal'), private.school_today() - 11, array[extract(isodow from private.school_today() - 11)]::smallint[]);
select is(pg_temp.days('{13,12,11,10,9}'), '11', 'each day goes by the first change after it');
update public.schedules set days = '{1,2,3}' where id = pg_temp.id('quran');

-- A first schedule
select pg_temp.on_schedule('bilal', null);
delete from public.earlier_days;
delete from public.times_away;
select is(pg_temp.without_sabaq(), 47, 'before the app knows any schedule, every day counts');
update public.schedules set days = array[extract(isodow from private.school_today())]::smallint[] where id = pg_temp.id('quran');
select pg_temp.on_schedule('bilal', 'quran');
select is(pg_temp.without_sabaq(), null, 'a first schedule counts for the days before it as well');
update public.schedules set days = '{1,2,3}' where id = pg_temp.id('quran');
select is(pg_temp.earlier(), '{1,2,3} until 0', 'also when its days are corrected on that day');
select pg_temp.on_schedule('bilal', 'early');
select is(pg_temp.earlier(), '{2,5} until 0', 'or when it was the wrong one');
select pg_temp.on_schedule('bilal', null);
select is(pg_temp.earlier(), null, 'and when it was a slip, nothing has changed');
select pg_temp.on_schedule('bilal', 'quran');
update public.earlier_days set until = private.school_today() - 5;
update public.schedules set days = '{4}' where id = pg_temp.id('quran');
select is(pg_temp.earlier(), '{1,2,3} until 5, {1,2,3} until 0', 'from the next day on, a change counts from its own day');
select pg_temp.on_schedule('bilal', null);
select is(pg_temp.earlier(), '{1,2,3} until 5, {1,2,3} until 0', 'whatever else happens that day');
update public.earlier_days set until = private.school_today() - 1 where until = private.school_today();
select pg_temp.on_schedule('bilal', 'early');
select is(pg_temp.earlier(), '{1,2,3} until 5, {1,2,3} until 1,  until 0', 'a second schedule is not a first one, although there was none in between');
select pg_temp.on_schedule('bilal', 'quran');
update public.schedules set days = '{1,2,3}' where id = pg_temp.id('quran');
delete from public.earlier_days;

-- Who may change them ---------------------------------------------------------------------
create function pg_temp.as_someone(name text) returns text language plpgsql as $$
begin
  perform pg_temp.sign_in(name);
  return concat_ws(' ', pg_temp.try('insert into public.schedules (name, days, starts_at) values (''Mine'', ''{1}'', ''08:00'')'),
    pg_temp.rows_changed('update public.schedules set name = ''Mine'''), pg_temp.rows_changed('delete from public.schedules'),
    (select count(*) from public.schedules where id in (pg_temp.id('quran'), pg_temp.id('early'))));
end $$;
select is(pg_temp.as_someone(name), '42501 0 0 2', name || ' can read a schedule, and not add, change or delete one')
from unnest(array['teacher_a', 'mother']) as name;
select is(pg_temp.as_someone('former_admin'), '42501 0 0 0', 'former_admin can do none of it');
select pg_temp.sign_out();
select is(pg_temp.try('select * from public.schedules'), '42501', 'signed out, nobody reads them');
select pg_temp.sign_in('admin');
create function pg_temp.add(name text, days text) returns text language sql as $$
  select pg_temp.try(format('insert into public.schedules (name, days, starts_at) values (%L, %L, ''08:00'')', name, days));
$$;
select is(pg_temp.add('Test Other', '{6}'), 'fine', 'an admin adds one');
select is(pg_temp.add(' test other', '{6}'), '23505', 'refused: the same name, also in small letters');
select is(pg_temp.add('Test', '{}'), '23514', 'refused: one without days');
select is(pg_temp.add('Test', '{1,8}'), '23514', 'refused: an eighth day');
select is(pg_temp.add(' ', '{1}'), '23514', 'refused: one without a name');
select is(pg_temp.rows_changed(format('delete from public.schedules where id = %L', pg_temp.id('quran'))), 1, 'an admin deletes one');
select is((select schedule_id from public.students where id = pg_temp.id('bilal')), null, 'and its students come on every school day again');
select pg_temp.be_owner();
select is(pg_temp.earlier(), '{1,2,3} until 0', 'from today on, and the days before go by the schedule that is gone');
select is(pg_temp.try_as(name, 'select * from public.earlier_days'), '42501', name || ' cannot read the earlier days') from unnest(array['admin', 'teacher_a']) as name;

select * from finish();
rollback;
