-- When a late student arrived (section 17 of the spec, migration 0014): the time belongs to Late only, and
-- changing it is signed like any other correction.
begin;
\ir helpers.psql
select plan(18);

create function pg_temp.save(how text, arrived text) returns void language plpgsql as $$
begin
  insert into public.attendance (student_id, day, status, arrived_at)
  values (pg_temp.id('maryam'), private.school_today() - 1, how::public.attendance_status, arrived::time)
  on conflict (student_id, day) do update set status = excluded.status, arrived_at = excluded.arrived_at;
end $$;
/** As a page does that was opened before there were times. */
create function pg_temp.save_old(how text) returns void language plpgsql as $$
begin
  insert into public.attendance (student_id, day, status) values (pg_temp.id('maryam'), private.school_today() - 1, how::public.attendance_status)
  on conflict (student_id, day) do update set status = excluded.status;
end $$;
create function pg_temp.marked() returns text language sql security definer as $$
  select concat_ws(' ', a.status, to_char(a.arrived_at, 'HH24:MI'), 'by', st.display_name)
  from public.attendance a join public.staff st on st.profile_id = a.marked_by
  where a.student_id = pg_temp.id('maryam') and a.day = private.school_today() - 1;
$$;

select pg_temp.sign_in('teacher_a');
select pg_temp.save('late', '08:25');
select is(pg_temp.marked(), 'late 08:25 by Test Teacher A', 'a teacher saves when a student arrived');
select pg_temp.sign_in('admin');
select pg_temp.save('late', '08:25');
select is(pg_temp.marked(), 'late 08:25 by Test Teacher A', 'the same again changes nothing');
select pg_temp.save_old('late');
select is(pg_temp.marked(), 'late 08:25 by Test Teacher A', 'an older page leaves the time alone');
select pg_temp.save('late', '08:20');
select is(pg_temp.marked(), 'late 08:20 by Test Admin', 'whoever corrects the time signs it');
select pg_temp.sign_in('teacher_a');
select pg_temp.save('late', null);
select is(pg_temp.marked(), 'late by Test Teacher A', 'and it can be taken out');
select pg_temp.save('late', '08:25');
select pg_temp.save_old('absent');
select is(pg_temp.marked(), 'absent by Test Teacher A', 'whoever is marked absent after all did not arrive');
select pg_temp.save_old('late');
select is(pg_temp.marked(), 'late by Test Teacher A', 'and the old time does not come back');
select pg_temp.save('present', '08:25');
select is(pg_temp.marked(), 'present by Test Teacher A', 'nobody is present with a time');

select pg_temp.save('late', '08:25');
select pg_temp.sign_in('other_parent');
select is((select arrived_at from public.attendance where student_id = pg_temp.id('maryam') and day = private.school_today() - 1), '08:25'::time, 'a parent sees when their child arrived');
update public.attendance set arrived_at = '07:00';
select is(pg_temp.marked(), 'late 08:25 by Test Teacher A', 'and cannot change it');
select pg_temp.sign_in('mother');
select is((select count(*) from public.attendance where student_id = pg_temp.id('maryam')), 0::bigint, 'another parent does not see it');

select pg_temp.be_owner();
update public.attendance set status = 'excused' where student_id = pg_temp.id('maryam') and day = private.school_today() - 1;
select is((select arrived_at from public.attendance where student_id = pg_temp.id('maryam') and day = private.school_today() - 1), null, 'the same goes for the server itself');

-- A correction of the time alone tells nobody anything.
select pg_temp.sign_in('teacher_a');
insert into public.attendance (student_id, day, status, arrived_at) values (pg_temp.id('maryam'), private.school_today(), 'late', '00:00')
on conflict (student_id, day) do update set status = excluded.status, arrived_at = excluded.arrived_at;
update public.attendance set arrived_at = null where student_id = pg_temp.id('maryam') and day = private.school_today();
select pg_temp.be_owner();
select is((select count(*) from public.messages where student_id = pg_temp.id('maryam') and kind <> 'daily_record'), 0::bigint, 'no message goes out about a late student');

-- A time that has not come yet. The zone is chosen so that it is between 6 in the morning and 6 in the evening
-- there, whenever this runs.
select pg_temp.be_owner();
update public.school_settings set time_zone = case when extract(hour from now() at time zone 'UTC') between 6 and 17 then 'Etc/UTC' else 'Pacific/Auckland' end;
delete from public.attendance where student_id = pg_temp.id('maryam');
create function pg_temp.arrives(minutes integer, back integer default 0) returns text language plpgsql as $$
begin
  insert into public.attendance (student_id, day, status, arrived_at)
  select pg_temp.id('maryam'), private.school_today() - back, 'late', (now() at time zone time_zone + make_interval(mins => minutes))::time from public.school_settings
  on conflict (student_id, day) do update set status = excluded.status, arrived_at = excluded.arrived_at;
  return 'fine';
exception when others then
  return sqlstate;
end $$;
select pg_temp.sign_in('teacher_a');
select is(pg_temp.arrives(2), '22023', 'refused: a time that has not come yet');
select is(pg_temp.arrives(0), 'fine', 'this minute');
select is(pg_temp.arrives(1), 'fine', 'and the next one, for a phone that runs ahead');
select is(pg_temp.arrives(30), '22023', 'refused: also as a correction');
select is(pg_temp.arrives(30, 1), 'fine', 'on an earlier day every time has come');

select * from finish();
rollback;
