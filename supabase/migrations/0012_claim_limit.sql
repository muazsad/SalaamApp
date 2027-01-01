-- One sender takes no more messages than it asks for. With few messages in the table, the database could choose
-- to look for the due ones again for each row it compares them with. Every look skipped the messages that were
-- already taken and found the next ones, so one sender took all of them. Now it looks once.

create or replace function public.claim_due_messages(p_limit integer default 100)
returns setof public.messages
language sql security invoker set search_path = '' as $$
  with due as materialized (
    select id from public.messages
    where sent_at is null and send_after <= now() and attempts < 5
    order by send_after
    limit p_limit
    for update skip locked
  )
  update public.messages m
  set attempts = m.attempts + 1, send_after = now() + interval '10 minutes'
  from due
  where m.id = due.id
  returning m.*;
$$;
