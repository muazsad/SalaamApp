-- Old messages go by themselves, and a phone's address is in one place only (section 5 of docs/SPEC.md).

-- A phone's address ------------------------------------------------------------------------------------
-- A ticket named the phone by its address. So the address stayed behind when the phone was taken off the list, for
-- example because someone else had signed in on it and then deleted their account. Now each phone has a number that
-- means nothing by itself, and a ticket holds that.

alter table public.push_tokens add column id uuid not null unique default gen_random_uuid();

alter table public.push_tickets add column phone_id uuid not null default gen_random_uuid();
update public.push_tickets t set phone_id = p.id from public.push_tokens p where p.token = t.token;
alter table public.push_tickets alter column phone_id drop default, drop column token;

-- The server writes the address of every request in its log. So a phone is taken off the list with a function, which
-- gets the address in the request itself. Nobody can read an address through the app, not even an admin: all that
-- Manage asks is whether someone has a phone.
create function private.remove_push_token(p_token text) returns void
language sql security definer set search_path = '' as $$
  delete from public.push_tokens where token = p_token and profile_id = (select auth.uid());
$$;
create function public.remove_push_token(p_token text) returns void
language sql security invoker set search_path = '' as $$
  select private.remove_push_token(p_token);
$$;

drop policy "remove own phone" on public.push_tokens;
revoke select, delete on public.push_tokens from authenticated;
grant select (profile_id) on public.push_tokens to authenticated;

-- Old messages -----------------------------------------------------------------------------------------

-- How long, in days. This is the one place to change it:
--   update public.school_settings set keep_messages_days = 60;
alter table public.school_settings
  add column keep_messages_days smallint not null default 30 check (keep_messages_days between 7 and 365);

-- When something last happened to a message: it was queued, tried, sent, not delivered or put aside.
alter table public.messages add column changed_at timestamptz not null default now();

create function private.note_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.changed_at := now();
  return new;
end;
$$;
create trigger note_change before update on public.messages
for each row execute function private.note_change();

-- When old messages were last looked for, whether or not there were any.
create table private.clean_up (
  only_row    boolean primary key default true check (only_row),
  finished_at timestamptz not null default now()
);
alter table private.clean_up enable row level security;
revoke all on private.clean_up from public, anon, authenticated, service_role;
insert into private.clean_up default values;

-- Takes away a limited number, and leaves the rest for the next run. What someone else is working on is left for the
-- next run as well, so this waits for nobody. The moment can be given, for the tests.
create function private.forget_old_messages(p_now timestamptz default now(), p_at_most integer default 1000) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  today   date;
  keep    interval;
  tickets integer;
  gone    integer;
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

  perform from private.clean_up for update skip locked;
  if found then
    update private.clean_up set finished_at = p_now where only_row;
  end if;
  return tickets + gone;
end;
$$;

-- Every hour, so that a night that was missed needs nothing special.
select cron.schedule('forget-old-messages', '23 * * * *', 'select private.forget_old_messages()');

-- The sender asks this, and says so in its log and in its answer.
create function public.clean_up_is_late() returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select from private.clean_up where finished_at > now() - interval '1 day');
$$;

revoke execute on function
  private.remove_push_token(text), public.remove_push_token(text),
  private.note_change(), private.forget_old_messages(timestamptz, integer), public.clean_up_is_late()
from public, anon, authenticated, service_role;
grant execute on function private.remove_push_token(text), public.remove_push_token(text) to authenticated;
grant execute on function public.clean_up_is_late() to service_role;
