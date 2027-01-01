-- Messages about announcements (section 5 of the spec, migration 0018): who is told, when, and what never goes out.
-- None of them may hold the text.
begin;
\ir helpers.psql
select plan(62);

select pg_temp.be_owner();
delete from public.announcements;
delete from public.messages;

/** Does something as someone, and says how many rows it changed or the code of the error. */
create function pg_temp.try_as(name text, command text) returns text language plpgsql as $$
declare
  n integer;
begin
  perform pg_temp.sign_in(name);
  execute command;
  get diagnostics n = row_count;
  perform pg_temp.be_owner();
  return n::text;
exception when others then
  perform pg_temp.be_owner();
  return sqlstate;
end $$;
/** For no class it is for everyone. */
create function pg_temp.classes(variadic classes text[]) returns uuid[] language sql as $$
  select case when cardinality(classes) > 0 then array(select pg_temp.id(one) from unnest(classes) as one) end;
$$;
create function pg_temp.post(who text, name text, variadic classes text[] default '{}') returns text language sql as $$
  select pg_temp.try_as(who, format('insert into public.announcements (id, text, class_ids) values (%L, %L, %L)', pg_temp.id(name), 'Secret plan', pg_temp.classes(variadic classes)));
$$;
create function pg_temp.move(who text, name text, variadic classes text[] default '{}') returns text language sql as $$
  select pg_temp.try_as(who, format('update public.announcements set class_ids = %L where id = %L', pg_temp.classes(variadic classes), pg_temp.id(name)));
$$;
create function pg_temp.people() returns table (name text) language sql as $$
  select unnest(array['admin', 'second_admin', 'former_admin', 'mother', 'father', 'other_parent', 'teacher_a', 'teacher_b'])
$$;
/** Who of the people in this test has a message in the queue about it, such as "father, mother". */
create function pg_temp.queued(about text) returns text language sql as $$
  select string_agg(p.name, ', ' order by p.name) from public.messages m join pg_temp.people() p on pg_temp.id(p.name) = m.profile_id
  where m.announcement_id = pg_temp.id(about);
$$;
/** The same, for those whom the sender would still send it to. */
create function pg_temp.goes_to(about text) returns text language plpgsql as $$
declare
  found bigint[]; answer text;
begin
  select array_agg(id) into found from public.messages;
  perform pg_temp.be_server();
  found := array(select public.announcements_to_send(found));
  perform pg_temp.be_owner();
  select string_agg(p.name, ', ' order by p.name) into answer from public.messages m join pg_temp.people() p on pg_temp.id(p.name) = m.profile_id
  where m.announcement_id = pg_temp.id(about) and m.id = any (found);
  return answer;
end $$;
/** Who finds it in the app, and finds it new. */
create function pg_temp.new_for(about text) returns text language plpgsql as $$
declare
  person text; answer text[] := '{}';
begin
  for person in select name from pg_temp.people() order by name loop
    perform pg_temp.sign_in(person);
    if exists (select from public.my_announcements() a where a.id = pg_temp.id(about) and a.is_new) then answer := answer || person; end if;
    perform pg_temp.be_owner();
  end loop;
  return nullif(array_to_string(answer, ', '), '');
end $$;
create function pg_temp.reads(who text, name text) returns text language sql as $$
  select pg_temp.try_as(who, format('select public.read_announcement(%L)', pg_temp.id(name)));
$$;
/** The sender picks up everything that is due in this many minutes. Says who of the people in this test it has in its hands. */
create function pg_temp.sender(minutes numeric, about text, sends boolean default true) returns text language plpgsql as $$
declare
  taken bigint[]; answer text;
begin
  update public.messages set send_after = send_after - minutes * interval '1 minute' where sent_at is null and send_after <> 'infinity';
  perform pg_temp.be_server();
  taken := array(select id from public.claim_due_messages(10000));
  perform pg_temp.be_owner();
  if sends then update public.messages set sent_at = now() where id = any (taken); end if;
  select string_agg(p.name, ', ' order by p.name) into answer from public.messages m join pg_temp.people() p on pg_temp.id(p.name) = m.profile_id
  where m.announcement_id = pg_temp.id(about) and m.id = any (taken);
  return answer;
end $$;

-- Who is told -----------------------------------------------------------------------------------------
select is(pg_temp.post('admin', 'all'), '1', 'an admin posts one for everyone');
select is(pg_temp.queued('all'), 'father, mother, other_parent, teacher_a', 'every parent is told, and nobody who is only a teacher or an admin');
select is((select array_agg(distinct send_after - now()) from public.messages), array[interval '2 minutes'], 'after two minutes');
select is((select string_agg(distinct title || '. ' || body, '') from public.messages), 'New announcement. Open the app to read it.', 'in these words');
select is((select count(*) from public.messages where messages::text ilike '%secret%'), 0::bigint, 'and not in those of the announcement');
select is(pg_temp.post('admin', 'a', 'class_a') || pg_temp.post('admin', 'b', 'class_b') || pg_temp.post('admin', 'both', 'class_a', 'class_b'), '111', 'and some for classes');
select is(pg_temp.queued('a'), 'father, mother, other_parent', 'the parents of that class');
select is(pg_temp.queued('b'), 'teacher_a', 'a teacher is told as a parent, and not about the class they teach');
select is(pg_temp.queued('both'), 'father, mother, other_parent, teacher_a', 'the parents of two classes');
select is(pg_temp.goes_to(about), pg_temp.new_for(about), 'the sender and the app agree about ' || about) from unnest(array['all', 'a', 'b', 'both']) as about;

select is(pg_temp.post('admin', 'all'), '23505', 'posted again after a lost answer');
select is((select count(*) from (select from public.messages group by profile_id, announcement_id having count(*) > 1) as twice), 0::bigint, 'nobody is told twice');

insert into public.guardians (profile_id, student_id) values (pg_temp.id('mother'), pg_temp.id('maryam')), (pg_temp.id('mother'), pg_temp.id('dawud')), (pg_temp.id('admin'), pg_temp.id('dawud'));
select is(pg_temp.post('admin', 'family', 'class_a', 'class_b'), '1', 'the mother has three children in two classes, and the admin one');
select is((select count(*) from public.messages where announcement_id = pg_temp.id('family') and profile_id = pg_temp.id('mother')), 1::bigint, 'she gets one message');
select is(pg_temp.queued('family'), 'father, mother, other_parent, teacher_a', 'and the admin none about what they posted');
select is(pg_temp.post('second_admin', 'other', 'class_b'), '1', 'another admin posts one');
select is(pg_temp.queued('other'), 'admin, mother, teacher_a', 'which the first one hears of as a parent');

-- Who cannot post cannot tell anybody anything
select is(pg_temp.post(who, 'no'), '42501', who || ' cannot post') from unnest(array['mother', 'teacher_a', 'former_admin']) as who;
select is(pg_temp.queued('no'), null, 'so nobody is told');

-- What changes before it goes out -----------------------------------------------------------------------
delete from public.announcements;
delete from public.guardians where profile_id in (pg_temp.id('mother'), pg_temp.id('admin')) and student_id <> pg_temp.id('yusuf');
select is((select count(*) from public.messages), 0::bigint, 'an announcement that is deleted takes its messages with it');

select pg_temp.post('admin', 'one', 'class_a');
select is(pg_temp.try_as('admin', format('update public.announcements set text = %L where id = %L', 'Other words', pg_temp.id('one'))), '1', 'the text is corrected');
select is((select array_agg(distinct send_after - now()) from public.messages), array[interval '2 minutes'], 'the messages stay as they are');
select is(pg_temp.reads('father', 'one'), '1', 'the father reads it in the app');
select is(pg_temp.goes_to('one'), 'mother, other_parent', 'so he needs no message');
delete from public.guardians where profile_id = pg_temp.id('mother');
select is(pg_temp.goes_to('one'), 'other_parent', 'neither does a mother who is not linked to the child any more');
insert into public.guardians (profile_id, student_id) values (pg_temp.id('mother'), pg_temp.id('yusuf'));
update public.students set left_on = private.school_today() where id = pg_temp.id('maryam');
select is(pg_temp.goes_to('one'), 'mother', 'or the parent of a child who has left');
update public.students set left_on = null, class_id = pg_temp.id('class_b') where id = pg_temp.id('maryam');
select is(pg_temp.goes_to('one'), 'mother', 'or is in another class now');
select is(pg_temp.goes_to('one'), pg_temp.new_for('one'), 'as in the app');
update public.students set class_id = pg_temp.id('class_a') where id = pg_temp.id('maryam');
update public.announcements set posted_on = private.school_today() - 14;
select is(pg_temp.goes_to('one'), pg_temp.new_for('one'), 'after two weeks it is not new for anyone');
select is(pg_temp.goes_to('one'), null, 'and no message goes out');
select is(pg_temp.move('admin', 'one', 'class_b'), '1', 'also not when it is changed to another class then');
select is(pg_temp.queued('one'), 'father, mother, other_parent', 'nobody is added');

-- Changed to other classes -------------------------------------------------------------------------------
delete from public.announcements;
select pg_temp.post('admin', 'one', 'class_a');
select is(pg_temp.move('admin', 'one', 'class_b'), '1', 'it was for the other class');
select is(pg_temp.goes_to('one'), 'teacher_a', 'only the parents of that one are told');
select is(pg_temp.move('admin', 'one', 'class_a', 'class_b'), '1', 'or for both after all');
select is(pg_temp.goes_to('one'), 'father, mother, other_parent, teacher_a', 'then all of them are');
select is(pg_temp.sender(2, 'one'), 'father, mother, other_parent, teacher_a', 'and it goes out');
select is(pg_temp.move('admin', 'one', 'class_a') || pg_temp.move('admin', 'one') || pg_temp.move('second_admin', 'one', 'class_b', 'class_a'), '111', 'changed back and forth after that');
select is(pg_temp.sender(600, 'one'), null, 'it is not sent again');

select pg_temp.post('admin', 'two', 'class_a');
select is(pg_temp.sender(2, 'two'), 'father, mother, other_parent', 'one that went out to one class');
select is(pg_temp.move('admin', 'two'), '1', 'and is for everyone now');
select is(pg_temp.sender(1.9, 'two'), null, 'waits for two minutes');
select is(pg_temp.sender(0.1, 'two'), 'teacher_a', 'and goes to the others only');

-- A parent who was linked after it was posted finds it in the app. A change for others is no news for them, and neither is
-- it for the admin who posted it.
insert into public.guardians (profile_id, student_id) values (pg_temp.id('admin'), pg_temp.id('yusuf'));
select pg_temp.post('admin', 'late', 'class_a');
insert into public.guardians (profile_id, student_id) values (pg_temp.id('second_admin'), pg_temp.id('yusuf'));
select is(pg_temp.new_for('late'), 'admin, father, mother, other_parent, second_admin', 'all of these see it in the app');
select is(pg_temp.queued('late'), 'father, mother, other_parent', 'and these are told');
select is(pg_temp.try_as('admin', format('update public.announcements set class_ids = null where id = %L', pg_temp.id('late'))), '1', 'when it is made one for everyone');
select is(pg_temp.queued('late'), 'father, mother, other_parent, teacher_a', 'only those are added who could not read it before');
delete from public.guardians where profile_id in (pg_temp.id('admin'), pg_temp.id('second_admin'));
delete from public.announcements where id = pg_temp.id('late');

-- The sender has the messages in its hands, and puts them aside because the class was taken out. Right then it is put back.
select pg_temp.post('admin', 'three', 'class_a');
select is(pg_temp.sender(2, 'three', false), 'father, mother, other_parent', 'the sender picks them up');
select is(pg_temp.move('admin', 'three', 'class_b') || pg_temp.move('admin', 'three', 'class_a'), '11', 'the class is taken out and put back');
update public.messages set send_after = 'infinity', last_error = 'not_theirs' where announcement_id = pg_temp.id('three') and attempts > 0;
select is((select count(*) from public.messages where announcement_id = pg_temp.id('three') and send_after = 'infinity' and profile_id <> pg_temp.id('teacher_a')), 0::bigint, 'so the sender has nothing left to put aside');
select is(pg_temp.sender(2, 'three'), 'father, mother, other_parent, teacher_a', 'and they go out after all');

-- Who can see the queue -------------------------------------------------------------------------------------
select is(pg_temp.try_as(who, 'select public.announcements_to_send(array[1])'), '42501', who || ' cannot ask what the sender asks') from unnest(array['admin', 'mother']) as who;
select is(pg_temp.try_as('admin', 'select id from public.messages where announcement_id is not null'), '0', 'an admin cannot see these messages, because they would show who has read what');
select throws_ok(format('insert into public.messages (profile_id, %s, kind, title, body) values (%L, %s, %L, %L, %L)', columns, pg_temp.id('mother'), vals, 'announcement', 'x', 'x'), '23514', null, 'refused: a message about ' || what)
from (values
  ('nothing', 'day', 'null'),
  ('a student and an announcement', 'student_id, announcement_id', format('%L, %L', pg_temp.id('yusuf'), pg_temp.id('one'))),
  ('a day without a student', 'day', 'current_date')
) as broken (what, columns, vals);

select * from finish();
rollback;
