-- What the Edge Function send-messages needs: its schedule, and which message each ticket is for.

-- A ticket is Expo's answer that it took a message for one phone. Whether the phone got it is known
-- about 15 minutes later. With these two columns the school then sees that an absence alert was not
-- delivered, and nothing is left of someone's phone once their account is deleted.
alter table public.push_tickets
  add column profile_id uuid not null references public.profiles (id) on delete cascade,
  add column message_id bigint references public.messages (id) on delete set null;

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net;

-- Every minute. The address and the key are in Vault, because each place has its own: README.md says
-- how to put them there. Until both are there, this does nothing.
select cron.schedule('send-messages', '* * * * *', $$
  select net.http_post(
    url     := project_url.decrypted_secret || '/functions/v1/send-messages',
    headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', cron_key.decrypted_secret),
    timeout_milliseconds := 55000
  )
  from vault.decrypted_secrets project_url, vault.decrypted_secrets cron_key
  where project_url.name = 'project_url' and cron_key.name = 'cron_key'
$$);

-- The schedule writes a line about each run, and never clears them by itself.
select cron.schedule('forget-old-runs', '0 8 * * *', $$
  delete from cron.job_run_details where end_time < now() - interval '7 days'
$$);
