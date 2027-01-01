-- Messages to parents about a new announcement (sections 5 and 19 of docs/SPEC.md). They use the same queue and the
-- same sender as everything else.
--
-- What they say can be read on a locked phone. So they never hold the text, and nothing here reads it.

alter type public.message_kind add value 'announcement';

-- These messages are about an announcement, and not about a student or a day. So a parent of several children gets one.
alter table public.messages
  add column announcement_id uuid references public.announcements (id) on delete cascade,
  alter column student_id drop not null,
  drop constraint about_a_day_or_a_report,
  add constraint about_one_thing check (num_nonnulls(day, report_id, announcement_id) = 1),
  add constraint about_a_student_or_everyone check ((student_id is null) = (announcement_id is not null)),
  add constraint once_for_each_announcement unique (announcement_id, profile_id);

-- An admin may read what is in the queue about any student, and "any" took in the messages without one. They would show
-- who has read an announcement, which nobody is told.
alter policy "teachers check alerts went out" on public.messages
  using (student_id is not null and private.can_manage_student(student_id));

-- Whether this person can read an announcement for these classes in the app, and it is still new there. The same rule
-- as in my_announcements (0016), for someone else than the person who asks.
create function private.is_news_for(p_profile_id uuid, p_class_ids uuid[], p_posted_on date) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_posted_on > private.school_today() - 14 and exists (
    select from public.guardians g
    join public.students s on s.id = g.student_id
    where g.profile_id = p_profile_id and (p_class_ids is null or s.class_id = any (p_class_ids))
      and (s.left_on is null or s.left_on > private.school_today())
  );
$$;

-- Queued by the database itself, so that it happens together with the announcement or not at all. When it is changed to
-- other classes, only the parents who could not read it before are added. Nobody is taken out here: the sender asks
-- announcements_to_send before it sends.
-- One who had a message that never went out, and can read it again now, gets it after all. The sender may be putting
-- that message aside at this very moment: it marks only rows with attempts > 0, so it leaves this one alone.
create function private.queue_announcement_notices() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.messages (profile_id, announcement_id, kind, title, body, send_after)
  select p.profile_id, new.id, 'announcement', 'New announcement', 'Open the app to read it.', now() + interval '2 minutes'
  from (select distinct profile_id from public.guardians) p
  where p.profile_id is distinct from auth.uid()     -- nobody is told of what they posted themselves
    and private.is_news_for(p.profile_id, new.class_ids, new.posted_on)
    and not (tg_op = 'UPDATE' and private.is_news_for(p.profile_id, old.class_ids, old.posted_on))
  on conflict (announcement_id, profile_id) do update
    set send_after = excluded.send_after, attempts = 0, last_error = null
    where messages.sent_at is null;
  return null;
end;
$$;

create trigger queue_announcement_notices_new
after insert on public.announcements
for each row execute function private.queue_announcement_notices();

create trigger queue_announcement_notices_changed
after update of class_ids on public.announcements
for each row when (new.class_ids is distinct from old.class_ids) execute function private.queue_announcement_notices();

-- For the sender only. Which of these messages should still go out: the parent can read the announcement now, and has
-- not done so yet.
create function public.announcements_to_send(p_ids bigint[]) returns setof bigint
language sql stable security invoker set search_path = '' as $$
  select m.id
  from public.messages m
  join public.announcements a on a.id = m.announcement_id
  where m.id = any (p_ids)
    and private.is_news_for(m.profile_id, a.class_ids, a.posted_on)
    and not exists (select from public.announcement_reads r where r.announcement_id = a.id and r.profile_id = m.profile_id);
$$;

revoke execute on function
  private.is_news_for(uuid, uuid[], date), private.queue_announcement_notices(), public.announcements_to_send(bigint[])
from public, anon, authenticated;
grant execute on function private.is_news_for(uuid, uuid[], date), public.announcements_to_send(bigint[]) to service_role;
