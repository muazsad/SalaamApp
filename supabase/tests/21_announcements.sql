-- Announcements (section 19 of the spec, migration 0016): who writes them, who reads them, and which are new.
begin;
\ir helpers.psql
select plan(42);

select pg_temp.be_owner();
delete from public.announcements;
create function pg_temp.try(command text) returns text language plpgsql as $$
begin
  execute command;
  return 'fine';
exception when others then
  return sqlstate;
end $$;
create function pg_temp.post(name text, words text, variadic classes text[] default '{}') returns text language sql as $$
  select pg_temp.try(format('insert into public.announcements (id, text, class_ids) values (%L, %L, %L)', pg_temp.id(name), words,
    case when cardinality(classes) > 0 then array(select pg_temp.id(one) from unnest(classes) as one) end));
$$;
/** "Trip new, Closed" for someone, the latest first. */
create function pg_temp.sees(who text) returns text language plpgsql as $$
declare
  answer text;
begin
  perform pg_temp.sign_in(who);
  select string_agg(concat_ws(' ', a.text, 'for ' || array_to_string(a.classes, ' and '), case when a.is_new then 'new' end), ', ') into answer from public.my_announcements() a;
  perform pg_temp.be_owner();
  return answer;
end $$;
create function pg_temp.reads(who text, name text) returns void language plpgsql as $$
begin
  perform pg_temp.sign_in(who);
  perform public.read_announcement(pg_temp.id(name));
  perform pg_temp.be_owner();
end $$;
/** Everything in one transaction has the same time, so the order is made here. */
create function pg_temp.posted(name text, minutes integer, days integer default 0) returns void language sql as $$
  update public.announcements set posted_at = now() - make_interval(mins => minutes, days => days), posted_on = private.school_today() - days where id = pg_temp.id(name);
$$;
create function pg_temp.class_name(class text) returns text language sql as $$ select name from public.classes where id = pg_temp.id(class) $$;

-- An admin writes -------------------------------------------------------------------
select pg_temp.sign_in('admin');
select is(pg_temp.post('closed', 'Closed'), 'fine', 'an admin posts one for everyone');
select is(pg_temp.post('trip', 'Trip', 'class_a'), 'fine', 'and one for a class');
select is(pg_temp.post('both', 'Both', 'class_a', 'class_b'), 'fine', 'or for two');
select is((select posted_on from public.announcements where id = pg_temp.id('trip')), private.school_today(), 'it has today''s date, by the school''s clock');
select is(pg_temp.post('trip', 'Again'), '23505', 'the same one is not posted twice');
select is(pg_temp.post('empty', '  '), '23514', 'refused: one without words');
select is(pg_temp.post('long', repeat('a', 1001)), '23514', 'refused: a longer one');
select is(pg_temp.post('longest', repeat('a', 1000)), 'fine', 'a thousand letters are fine');
select is(pg_temp.rows_changed(format('delete from public.announcements where id = %L', pg_temp.id('longest'))), 1, 'an admin deletes one');
select is(pg_temp.try('insert into public.announcements (id, text, class_ids) values (gen_random_uuid(), ''Nobody'', ''{}'')'), '23514', 'refused: one for no class');
select is(pg_temp.try('insert into public.announcements (id, text, posted_on) values (gen_random_uuid(), ''Old'', ''2020-01-01'')'), '42501', 'refused: a date of one''s own');
select is(pg_temp.try('update public.announcements set posted_at = now()'), '42501', 'also later');
select is(pg_temp.try('select * from public.announcement_reads'), '42501', 'an admin is not told who has read what');

-- Parents read ------------------------------------------------------------------------
select pg_temp.be_owner();
select pg_temp.posted('closed', 3);
select pg_temp.posted('trip', 2);
select pg_temp.posted('both', 1);
select is(pg_temp.sees('mother'), format('Both for %1$s new, Trip for %1$s new, Closed new', pg_temp.class_name('class_a')), 'a parent gets those for everyone and for the class of their child, and no name of another class');
select is(pg_temp.sees('teacher_a'), format('Both for %s new, Closed new', pg_temp.class_name('class_b')), 'a teacher gets them only as a parent, not for the class they teach');
select is(pg_temp.sees(name), null, name || ' has no child, and gets none') from unnest(array['teacher_b', 'admin']) as name;
insert into public.guardians (profile_id, student_id) values (pg_temp.id('admin'), pg_temp.id('dawud')), (pg_temp.id('mother'), pg_temp.id('dawud'));
select is(pg_temp.sees('admin'), format('Both for %s new, Closed new', pg_temp.class_name('class_b')), 'an admin with a child gets the same as any parent');
select is(pg_temp.sees('mother'), format('Both for %1$s and %2$s new, Trip for %1$s new, Closed new', pg_temp.class_name('class_a'), pg_temp.class_name('class_b')), 'a parent of children in two classes gets each one once');
delete from public.guardians where student_id = pg_temp.id('dawud') and profile_id in (pg_temp.id('admin'), pg_temp.id('mother'));

-- Reading one
select pg_temp.reads('mother', 'trip');
select pg_temp.reads('mother', 'trip');
select is(pg_temp.sees('mother'), format('Both for %1$s new, Trip for %1$s, Closed new', pg_temp.class_name('class_a')), 'one that was read is not new, and stays in the list');
select is(pg_temp.sees('father'), format('Both for %1$s new, Trip for %1$s new, Closed new', pg_temp.class_name('class_a')), 'for the other parent it still is');
select pg_temp.reads('teacher_a', 'trip');
select pg_temp.reads('mother', 'nothing');
select is((select count(*) from public.announcement_reads), 1::bigint, 'one that is gone, or is for others, cannot be read');
update public.announcements set text = 'Trip moved' where id = pg_temp.id('trip');
select is(pg_temp.sees('mother'), format('Both for %1$s new, Trip moved for %1$s, Closed new', pg_temp.class_name('class_a')), 'a corrected one is not new again');

-- New for two weeks
select pg_temp.posted('both', 0, 13);
select is(pg_temp.sees('father'), format('Trip moved for %1$s new, Closed new, Both for %1$s new', pg_temp.class_name('class_a')), 'after 13 days it is still new');
select pg_temp.posted('both', 0, 14);
select is(pg_temp.sees('father'), format('Trip moved for %1$s new, Closed new, Both for %1$s', pg_temp.class_name('class_a')), 'after 14 it is not');

-- Children who leave or move
update public.students set left_on = private.school_today() + 1 where id = pg_temp.id('yusuf');
select is(pg_temp.sees('father') is not null, true, 'until the last day at the school');
update public.students set left_on = private.school_today() where id = pg_temp.id('yusuf');
select is(pg_temp.sees('father'), null, 'and not after it');
update public.students set left_on = null, class_id = pg_temp.id('class_b') where id = pg_temp.id('yusuf');
select is(pg_temp.sees('father'), format('Closed new, Both for %s', pg_temp.class_name('class_b')), 'in another class they get the ones of that class');

-- A long list
insert into public.announcements (id, text, posted_at) select gen_random_uuid(), 'Old', now() - interval '90 days' from generate_series(1, 60);
select pg_temp.sign_in('father');
select is((select count(*) from public.my_announcements()), 50::bigint, 'the latest fifty');
select is((select text from public.my_announcements() limit 1), 'Closed', 'the newest first');

-- Everyone else --------------------------------------------------------------------------
create function pg_temp.as_someone(name text) returns text language plpgsql as $$
begin
  perform pg_temp.sign_in(name);
  return concat_ws(' ', pg_temp.post('mine', 'Mine'), pg_temp.rows_changed('update public.announcements set text = ''Mine'''),
    pg_temp.rows_changed('delete from public.announcements'), (select count(*) from public.announcements));
end $$;
select is(pg_temp.as_someone(name), '42501 0 0 0', name || ' cannot write one, or read the table')
from unnest(array['teacher_a', 'mother', 'former_admin']) as name;
select is(pg_temp.try(command), '42501', 'nobody writes who has read what: ' || command)
from unnest(array['select * from public.announcement_reads', 'insert into public.announcement_reads values (gen_random_uuid(), gen_random_uuid())', 'delete from public.announcement_reads']) as command;
select pg_temp.sign_out();
select is(pg_temp.try(command), '42501', 'signed out: ' || command)
from unnest(array['select * from public.announcements', 'select * from public.my_announcements()', 'select public.read_announcement(gen_random_uuid())']) as command;

-- What goes with them
select pg_temp.be_owner();
select is((select count(*) from public.announcement_reads), 1::bigint, 'one is read');
delete from public.announcements where id = pg_temp.id('trip');
select is((select count(*) from public.announcement_reads), 0::bigint, 'and that goes together with the announcement');
select pg_temp.reads('mother', 'closed');
delete from public.profiles where id = pg_temp.id('mother');
select is((select count(*) from public.announcement_reads), 0::bigint, 'or with the account');

select * from finish();
rollback;
