-- Texting, built and switched off (section 23 of docs/SPEC.md). Nothing here changes anything for anyone until
-- private.texting says that it is on, and the Edge Function send-texts has its settings.

-- The switch ----------------------------------------------------------------------------------------------
-- Out of reach of the app, also for an admin, because switching it on costs money and needs the school's registration:
--   update private.texting set is_on = true, contact = 'office@school.example or (413) 555-0100';

create table private.texting (
  only_row   boolean primary key default true check (only_row),
  is_on      boolean not null default false,
  -- Whether the day's record is texted as well. It has lesson results and notes in it, and a text is not encrypted.
  day_record boolean not null default false,
  -- What HELP is answered with.
  contact    text check (length(trim(contact)) between 5 and 100),
  constraint help_needs_a_contact check (not is_on or contact is not null)
);
alter table private.texting enable row level security;
revoke all on private.texting from public, anon, authenticated, service_role;
insert into private.texting default values;

-- The test site never texts anyone, whatever the switch says.
create function private.texting_is_on() returns boolean
language sql stable security definer set search_path = '' as $$
  select is_on and to_regnamespace('test_site') is null from private.texting;
$$;

-- The agreement ------------------------------------------------------------------------------------------

-- The words that parents sign, whole. A wording that was used is never changed: new words are a new one.
create table public.text_wordings (
  version  text primary key check (length(trim(version)) between 1 and 40),   -- also printed on the form
  words    text not null check (length(trim(words)) between 1 and 4000),
  added_at timestamptz not null default now()
);

create table public.text_agreements (
  id           uuid primary key,                     -- made by the app, so that saving twice adds one
  profile_id   uuid not null references public.profiles (id) on delete cascade,
  phone        text not null check (phone ~ '^\+1[2-9][0-9]{9}$'),
  agreed_on    date not null,                        -- the day on the form
  how          text not null check (how in ('enrollment_form', 'later_form')),
  wording      text not null references public.text_wordings (version) on delete restrict,
  recorded_by  uuid references public.profiles (id) on delete set null,
  recorded_at  timestamptz not null default now(),
  confirmed_at timestamptz,                          -- when the text to confirm went out. Nothing else goes before it.
  ended_at     timestamptz,
  ended_by     text check (ended_by in ('stop', 'school', 'new_number')),
  check ((ended_at is null) = (ended_by is null))
);
create unique index one_agreement_at_a_time on public.text_agreements (profile_id) where ended_at is null;
create index on public.text_agreements (profile_id);
create index on public.text_agreements (phone) where ended_at is null;

-- Numbers and not people, so that it still holds when an account is removed and added again.
create table public.text_stops (
  phone      text primary key check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  stopped_at timestamptz not null default now(),
  started_at timestamptz                             -- null = never text this number
);

-- A date alone does not say how somebody agreed, or to which words. So nobody is taken over from here.
alter table public.profiles drop column sms_agreed_at;

-- The queue ----------------------------------------------------------------------------------------------
-- The words are not here: they are made from the message right before it goes.

create table public.texts (
  id           bigint generated always as identity primary key,
  agreement_id uuid not null references public.text_agreements (id) on delete cascade,
  kind         text not null check (kind in ('confirmation', 'absence', 'absence_correction', 'daily_record')),
  message_id   bigint unique references public.messages (id) on delete set null,
  student_id   uuid references public.students (id) on delete cascade,
  day          date,
  queued_at    timestamptz not null default now(),
  send_after   timestamptz not null default now(),   -- infinity = put aside
  attempts     smallint not null default 0,
  sent_at      timestamptz,                          -- when Twilio took it
  sid          text unique,                          -- Twilio's own number for it
  last_error   text,
  changed_at   timestamptz not null default now(),
  check ((kind = 'confirmation') = (student_id is null)),
  check ((kind = 'confirmation') = (day is null))
);
create unique index confirmed_once on public.texts (agreement_id) where kind = 'confirmation';
create index on public.texts (agreement_id);
create index on public.texts (send_after) where sent_at is null;
create trigger note_change before update on public.texts
for each row execute function private.note_change();

alter table public.text_wordings   enable row level security;
alter table public.text_agreements enable row level security;
alter table public.text_stops      enable row level security;
alter table public.texts           enable row level security;
revoke all on public.text_wordings, public.text_agreements, public.text_stops, public.texts from anon, authenticated;
grant all on public.text_wordings, public.text_agreements, public.text_stops, public.texts to service_role;
grant select on public.text_wordings to authenticated;
create policy "only admins" on public.text_wordings for select to authenticated using ((select private.is_admin()));

-- What ends an agreement ---------------------------------------------------------------------------------

-- Someone agreed for one number, not for every number they will ever have.
create function private.end_agreement_of_old_number() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.text_agreements set ended_at = now(), ended_by = 'new_number' where profile_id = new.id and ended_at is null;
  return null;
end;
$$;
create trigger end_agreement_of_old_number after update of phone on public.profiles
for each row when (new.phone is distinct from old.phone) execute function private.end_agreement_of_old_number();

-- However it ends, what still waits is put aside.
create function private.put_texts_aside() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.texts set send_after = 'infinity', last_error = 'agreement_ended' where agreement_id = new.id and sent_at is null;
  return null;
end;
$$;
create trigger put_texts_aside after update of ended_at on public.text_agreements
for each row when (new.ended_at is not null and old.ended_at is null) execute function private.put_texts_aside();

create function private.stop_texts(p_phone text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.text_stops (phone) values (p_phone)
  on conflict (phone) do update set stopped_at = now(), started_at = null;
  update public.text_agreements set ended_at = now(), ended_by = 'stop' where phone = p_phone and ended_at is null;
end;
$$;

-- An alert can become new again, because the student was marked absent once more (0001). Then it needs a new text, and
-- the old one stays behind, to show what this parent was told.
create function private.part_from_text() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.texts set message_id = null where message_id = new.id;
  return null;
end;
$$;
create trigger part_from_text after update of attempts on public.messages
for each row when (new.attempts = 0 and old.attempts > 0) execute function private.part_from_text();

-- For an admin's screen ------------------------------------------------------------------------------------
-- The table would repeat the phone number in its errors. So whatever it would refuse is refused here first.

create function private.record_text_agreement(p_id uuid, p_profile_id uuid, p_phone text, p_agreed_on date, p_how text, p_wording text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  now_phone text;
  known     public.text_agreements;
  stopped   boolean;
begin
  if not private.is_admin() then
    raise exception 'Only an admin can record an agreement.' using errcode = '42501';
  end if;
  if p_id is null or p_agreed_on is null or p_agreed_on not between '2020-01-01' and private.school_today()
     or p_how is null or p_how not in ('enrollment_form', 'later_form')
     or not exists (select from public.text_wordings where version = p_wording) then
    raise exception 'An agreement needs a day that is not in the future, a form and its wording.' using errcode = '22023';
  end if;

  select phone into now_phone from public.profiles where id = p_profile_id for no key update;
  if not found then
    raise exception 'This person is not there any more.' using errcode = 'P0002';
  end if;
  stopped := exists (
    select from public.text_stops
    where phone = now_phone and (stopped_at at time zone (select time_zone from public.school_settings))::date > p_agreed_on
  );
  select * into known from public.text_agreements where id = p_id;
  if found then
    if known.profile_id <> p_profile_id then
      raise exception 'This is the agreement of someone else.' using errcode = '42501';
    end if;
    -- The same press of Save, sent again because no answer came. Something may have been corrected in between, and that
    -- counts until the parent has heard of it. After that a record is never rewritten.
    if known.ended_at is not null or (known.agreed_on, known.how, known.wording) = (p_agreed_on, p_how, p_wording) then
      return;
    end if;
    if known.confirmed_at is not null or known.recorded_by is distinct from auth.uid() then
      raise exception 'This agreement is confirmed already.' using errcode = 'CP005';
    end if;
    if stopped then
      raise exception 'They replied STOP after that day.' using errcode = 'CP006';
    end if;
    update public.text_agreements set agreed_on = p_agreed_on, how = p_how, wording = p_wording where id = p_id;
    return;
  end if;
  -- It is for the number that the admin has seen, and there is one at a time.
  if now_phone is distinct from p_phone or exists (select from public.text_agreements where profile_id = p_profile_id and ended_at is null) then
    raise exception 'Someone else has changed this meanwhile.' using errcode = 'CP005';
  end if;
  if now_phone is null or now_phone !~ '^\+1[2-9][0-9]{9}$' then
    raise exception 'Only numbers in the United States and Canada get texts.' using errcode = '22023';
  end if;
  if not exists (select from public.guardians where profile_id = p_profile_id) then
    raise exception 'Only a parent gets texts.' using errcode = '22023';
  end if;
  if stopped then
    raise exception 'They replied STOP after that day.' using errcode = 'CP006';
  end if;

  insert into public.text_agreements (id, profile_id, phone, agreed_on, how, wording, recorded_by)
  values (p_id, p_profile_id, now_phone, p_agreed_on, p_how, p_wording, auth.uid());
  insert into public.texts (agreement_id, kind, send_after) values (p_id, 'confirmation', now() + interval '2 minutes');
end;
$$;

create function private.end_text_agreement(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'Only an admin can end an agreement.' using errcode = '42501';
  end if;
  update public.text_agreements set ended_at = now(), ended_by = 'school' where id = p_id and ended_at is null;
end;
$$;

-- Nobody tries this text again: its number cannot get texts, or five tries failed and the last one is over. Without a
-- text at all, there is nothing to wait for either.
create function private.gave_up(t public.texts) returns boolean
language sql stable set search_path = '' as $$
  select t.id is null or t.sent_at is null and (t.send_after = 'infinity' or t.attempts >= 5 and t.send_after <= now());
$$;

-- An admin has the text to confirm tried again, because nothing else goes before it. It still counts as tried once, so
-- that the sender first looks whether Twilio took it after all.
create function private.confirm_again(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'Only an admin can send this again.' using errcode = '42501';
  end if;
  update public.texts t set attempts = 1, send_after = now(), last_error = null
  from public.text_agreements a
  where a.id = p_id and a.ended_at is null and a.confirmed_at is null
    and t.agreement_id = a.id and t.kind = 'confirmation' and private.gave_up(t);
end;
$$;

-- How it stands with one parent: the agreement that holds, or the last one that ended.
create function private.text_status(p_profile_id uuid)
returns table (is_on boolean, agreement_id uuid, agreed_on date, how text, wording text, confirmation text, ended_at timestamptz, ended_by text, stopped_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'Only an admin can see agreements.' using errcode = '42501';
  end if;
  return query
  select private.texting_is_on(), a.id, a.agreed_on, a.how, a.wording,
         case when a.id is null then null
              when a.confirmed_at is null and private.gave_up(t) then 'not_sent'
              when a.confirmed_at is null then 'waiting'
              when t.last_error is not null then 'failed'
              else 'sent' end,
         a.ended_at, a.ended_by, s.stopped_at
  from public.profiles p
  left join lateral (
    select * from public.text_agreements o where o.profile_id = p.id order by o.ended_at desc nulls first, o.recorded_at desc limit 1
  ) a on true
  left join public.texts t on t.agreement_id = a.id and t.kind = 'confirmation'
  left join public.text_stops s on s.phone = p.phone and s.started_at is null
  where p.id = p_profile_id;
end;
$$;

create function public.record_text_agreement(p_id uuid, p_profile_id uuid, p_phone text, p_agreed_on date, p_how text, p_wording text) returns void
language sql security invoker set search_path = '' as $$
  select private.record_text_agreement(p_id, p_profile_id, p_phone, p_agreed_on, p_how, p_wording);
$$;
create function public.end_text_agreement(p_id uuid) returns void
language sql security invoker set search_path = '' as $$
  select private.end_text_agreement(p_id);
$$;
create function public.confirm_again(p_id uuid) returns void
language sql security invoker set search_path = '' as $$
  select private.confirm_again(p_id);
$$;
create function public.text_status(p_profile_id uuid)
returns table (is_on boolean, agreement_id uuid, agreed_on date, how text, wording text, confirmation text, ended_at timestamptz, ended_by text, stopped_at timestamptz)
language sql stable security invoker set search_path = '' as $$
  select * from private.text_status(p_profile_id);
$$;

-- For the senders ------------------------------------------------------------------------------------------

-- send-messages gives the messages that it has just failed to deliver, in the same run. So nobody else is working on
-- them, and from here on the news is the text's alone: a message that is handed over is never picked up again.
create function public.hand_over_to_texts(p_ids bigint[]) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  taken bigint[];
begin
  if not private.texting_is_on() then
    return 0;
  end if;
  with lost as (
    select m.id, m.kind, m.student_id, m.day, a.id as agreement_id
    from public.messages m
    join public.text_agreements a on a.profile_id = m.profile_id and a.ended_at is null
    where m.id = any (p_ids) and m.attempts > 0
      and not exists (select from public.text_stops s where s.phone = a.phone and s.started_at is null)
      and (m.kind in ('absence', 'absence_correction') or m.kind = 'daily_record' and (select day_record from private.texting))
      and case when m.sent_at is null then m.last_error = 'no_phone' or m.attempts >= 5 else m.last_error = 'not_delivered' end
    for update of m
  ), added as (
    insert into public.texts (agreement_id, kind, message_id, student_id, day)
    select agreement_id, kind::text, id, student_id, day from lost
    on conflict (message_id) do nothing
    returning message_id
  )
  select array_agg(message_id) into taken from added;
  update public.messages set send_after = 'infinity' where id = any (taken) and sent_at is null;
  return coalesce(cardinality(taken), 0);
end;
$$;

-- Whether what this text says is still true, and still news.
create function private.text_is_true(t public.texts, p_now timestamptz) returns boolean
language sql stable security definer set search_path = '' as $$
  select case t.kind
    when 'absence' then t.day = today
      and exists (select from public.attendance where student_id = t.student_id and day = t.day and status = 'absent')
    when 'absence_correction' then t.day = today
      and exists (select from public.attendance where student_id = t.student_id and day = t.day and status in ('present', 'late'))
      and (  -- this parent was told of the absence, by text or in the app
        exists (
          select from public.texts o join public.text_agreements a on a.id = o.agreement_id
          where a.profile_id = (select profile_id from public.text_agreements where id = t.agreement_id)
            and o.kind = 'absence' and o.student_id = t.student_id and o.day = t.day and o.attempts > 0
        ) or exists (
          select from public.messages m
          where m.profile_id = (select profile_id from public.text_agreements where id = t.agreement_id)
            and m.kind = 'absence' and m.student_id = t.student_id and m.day = t.day and m.sent_at is not null and m.last_error is null
        )
      )
    when 'daily_record' then t.day >= today - 1 and (select day_record from private.texting)
    else true
  end
  from (select (p_now at time zone time_zone)::date as today from public.school_settings) as school;
$$;

-- Hands out the texts that may go at this moment, never the same one to two runs at once. Everything that can stop a
-- text is asked here, so a sender takes a few at a time and sends them at once. Anything that is not marked as sent comes
-- back ten minutes later, five tries in all. A text to confirm stays true, and everything else waits for it, so its tries
-- are further apart and outlast a fault of some hours. The moment can be given, for the tests.
create function public.claim_due_texts(p_limit integer default 10, p_now timestamptz default now())
returns table (id bigint, phone text, kind text, title text, body text, school_name text, attempts smallint, queued_at timestamptz)
language sql security definer set search_path = '' as $$
  with due as materialized (
    select t.id
    from public.texts t
    join public.text_agreements a on a.id = t.agreement_id
    join public.profiles p on p.id = a.profile_id
    left join public.messages m on m.id = t.message_id
    where private.texting_is_on()
      and (p_now at time zone (select time_zone from public.school_settings))::time >= '08:00'
      and (p_now at time zone (select time_zone from public.school_settings))::time < '20:00'
      and t.sent_at is null and t.send_after <= p_now and t.attempts < 5
      and a.ended_at is null and a.phone = p.phone
      and not exists (select from public.text_stops s where s.phone = a.phone and s.started_at is null)
      and exists (select from public.guardians g where g.profile_id = a.profile_id and (t.student_id is null or g.student_id = t.student_id))
      and (t.kind = 'confirmation'
           or a.confirmed_at is not null and m.id is not null and (m.sent_at is null or m.last_error = 'not_delivered'))
      and private.text_is_true(t, p_now)
    order by t.kind = 'daily_record', t.send_after, t.id
    limit p_limit
    for update of t, a skip locked                   -- a STOP that comes in now waits until these are handed out
  ), taken as (
    update public.texts t set attempts = t.attempts + 1, send_after = p_now + case
      when t.kind = 'confirmation' then ('{10 minutes,30 minutes,2 hours,6 hours,10 minutes}'::interval[])[t.attempts + 1]
      else interval '10 minutes' end
    from due where t.id = due.id
    returning t.*
  )
  select t.id, a.phone, t.kind, m.title, m.body, (select school_name from public.school_settings), t.attempts, t.queued_at
  from taken t
  join public.text_agreements a on a.id = t.agreement_id
  left join public.messages m on m.id = t.message_id;
$$;

-- Twilio took it. The message counts as sent too, so that staff see that the parent was told.
create function public.text_accepted(p_id bigint, p_sid text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  it public.texts;
begin
  update public.texts set sent_at = now(), sid = p_sid, last_error = null where id = p_id and sent_at is null returning * into it;
  if not found then
    return;
  end if;
  if it.kind = 'confirmation' then
    update public.text_agreements set confirmed_at = now() where id = it.agreement_id and confirmed_at is null;
  end if;
  update public.messages set sent_at = now(), send_after = now(), last_error = null where id = it.message_id and attempts > 0;
end;
$$;

-- Not sent. It is tried again, unless p_final says that this cannot help. "opted_out" is a STOP that only Twilio knew of.
create function public.text_refused(p_id bigint, p_why text, p_final boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  number text;
begin
  update public.texts set last_error = left(p_why, 50), send_after = case when p_final then 'infinity' else send_after end
  where id = p_id and sent_at is null;
  if p_why = 'opted_out' then
    select a.phone into number from public.texts t join public.text_agreements a on a.id = t.agreement_id where t.id = p_id;
    if found then
      perform private.stop_texts(number);
    end if;
  end if;
end;
$$;

-- What the phone company says later. It can come before the sender has noted that the text went out, or when the sender
-- never got its answer. Only the last word is passed on here, so the order does not matter.
create function public.text_outcome(p_id bigint, p_sid text, p_arrived boolean, p_why text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  it public.texts;
begin
  perform public.text_accepted(p_id, p_sid);
  select * into it from public.texts where id = p_id and sid = p_sid;
  if not found or p_arrived then
    return;
  end if;
  update public.texts set last_error = coalesce(left(p_why, 50), 'not_delivered') where id = p_id;
  update public.messages set last_error = 'not_delivered' where id = it.message_id and sent_at is not null;
  if p_why = 'opted_out' then
    perform private.stop_texts((select phone from public.text_agreements where id = it.agreement_id));
  end if;
end;
$$;

-- STOP or START from a phone. Gives what an answer needs. STOP counts also while texting is switched off.
create function public.text_reply(p_phone text, p_word text) returns table (school_name text, contact text)
language plpgsql security definer set search_path = '' as $$
begin
  if p_phone ~ '^\+[1-9][0-9]{7,14}$' then
    if p_word = 'stop' then
      perform private.stop_texts(p_phone);
    elsif p_word = 'start' then
      update public.text_stops set started_at = now() where phone = p_phone and started_at is null;
    end if;
  end if;
  return query select s.school_name, t.contact from public.school_settings s, private.texting t;
end;
$$;

-- What is kept -----------------------------------------------------------------------------------------------
-- The one from 0020, and then the texts. One that confirms an agreement may have to wait for months, and as long as the
-- agreement holds without it, an admin can have it tried again.

create or replace function private.forget_old_messages(p_now timestamptz default now(), p_at_most integer default 1000) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  today   date;
  keep    interval;
  tickets integer;
  gone    integer;
  said    integer;
begin
  select (p_now at time zone time_zone)::date, make_interval(days => keep_messages_days) into today, keep
  from public.school_settings;

  -- The sender settles its tickets within a day, and Expo knows nothing about them after that. These are what it leaves
  -- behind when it does not run.
  with old as materialized (
    select id from public.push_tickets
    where created_at < p_now - interval '2 days'
    order by created_at
    limit p_at_most
    for update skip locked
  )
  delete from public.push_tickets t using old where t.id = old.id;
  get diagnostics tickets = row_count;

  -- Only what is over and done with. A message that can still be sent is never too old. And however short the time is
  -- set, two things stay for as long as the row keeps someone from being told twice: a message about today, and one about
  -- an announcement that is still new (private.is_news_for).
  with old as materialized (
    select id from public.messages m
    where changed_at < p_now - keep
      and (sent_at is not null or attempts >= 5 or send_after = 'infinity')
      and (day is null or day < today)
      and not exists (select from public.announcements a where a.id = m.announcement_id and a.posted_on > today - 14)
    order by changed_at
    limit p_at_most
    for update skip locked
  )
  delete from public.messages m using old where m.id = old.id;
  get diagnostics gone = row_count;

  with old as materialized (
    select id from public.texts
    where changed_at < p_now - keep
      and case when kind = 'confirmation' then sent_at is not null or exists (select from public.text_agreements a where a.id = agreement_id and a.ended_at is not null) else day < today - 1 end
    order by changed_at
    limit p_at_most
    for update skip locked
  )
  delete from public.texts t using old where t.id = old.id;
  get diagnostics said = row_count;

  perform from private.clean_up for update skip locked;
  if found then
    update private.clean_up set finished_at = p_now where only_row;
  end if;
  return tickets + gone + said;
end;
$$;

-- The schedule -----------------------------------------------------------------------------------------------
-- As for send-messages (0004), and only while texting is on.
select cron.schedule('send-texts', '* * * * *', $$
  select net.http_post(
    url     := project_url.decrypted_secret || '/functions/v1/send-texts',
    headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', cron_key.decrypted_secret),
    timeout_milliseconds := 55000
  )
  from vault.decrypted_secrets project_url, vault.decrypted_secrets cron_key
  where project_url.name = 'project_url' and cron_key.name = 'cron_key' and private.texting_is_on()
$$);

-- Who may call what ------------------------------------------------------------------------------------------
revoke execute on function
  private.texting_is_on(), private.end_agreement_of_old_number(), private.put_texts_aside(), private.stop_texts(text), private.part_from_text(),
  private.record_text_agreement(uuid, uuid, text, date, text, text), public.record_text_agreement(uuid, uuid, text, date, text, text),
  private.end_text_agreement(uuid), public.end_text_agreement(uuid), private.text_status(uuid), public.text_status(uuid),
  private.confirm_again(uuid), public.confirm_again(uuid), private.gave_up(public.texts),
  private.text_is_true(public.texts, timestamptz),
  public.hand_over_to_texts(bigint[]), public.claim_due_texts(integer, timestamptz), public.text_accepted(bigint, text),
  public.text_refused(bigint, text, boolean), public.text_outcome(bigint, text, boolean, text), public.text_reply(text, text)
from public, anon, authenticated, service_role;
grant execute on function
  private.record_text_agreement(uuid, uuid, text, date, text, text), public.record_text_agreement(uuid, uuid, text, date, text, text),
  private.end_text_agreement(uuid), public.end_text_agreement(uuid), private.text_status(uuid), public.text_status(uuid),
  private.confirm_again(uuid), public.confirm_again(uuid)
to authenticated;
grant execute on function
  public.hand_over_to_texts(bigint[]), public.claim_due_texts(integer, timestamptz), public.text_accepted(bigint, text),
  public.text_refused(bigint, text, boolean), public.text_outcome(bigint, text, boolean, text), public.text_reply(text, text)
to service_role;
