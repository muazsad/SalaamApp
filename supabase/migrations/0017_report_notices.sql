-- Messages about reported absences (section 5 of docs/SPEC.md): to the admins when a parent reports one, and to that
-- parent when an admin has decided. They use the same queue and the same sender as everything else.
--
-- What they say can be read on a locked phone. So they never hold the reason, and nothing here reads it.

alter type public.message_kind add value 'absence_report';     -- to admins
alter type public.message_kind add value 'absence_decision';   -- to the parent who reported it

-- These messages are about a report, and not about a day: two reports can start on the same day. Without a day the
-- rule of one message for each person, student, day and kind does not touch them, and they get a rule of their own.
alter table public.messages
  add column report_id uuid references public.absence_reports (id) on delete cascade,
  alter column day drop not null,
  add constraint about_a_day_or_a_report check ((day is null) = (report_id is not null)),
  add constraint once_for_each_report unique (report_id, profile_id, kind);

-- Queued by the database itself, so that a message always matches what was saved.
-- The last message a parent gets must be the decision that stands. So there is one row for it, which a new decision
-- writes over and makes new again. The sender may just be sending the old one: it marks only rows with attempts > 0,
-- so it leaves the new decision alone, and two minutes is longer than one run of it can take.
create function private.queue_report_notices() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  child text;
  days  text;
begin
  select full_name into child from public.students where id = new.student_id;

  if new.status = 'waiting' then
    insert into public.messages (profile_id, student_id, report_id, kind, title, body, send_after)
    select profile_id, new.student_id, new.id, 'absence_report',
           'Absence reported for ' || child,
           'Open the app to see the days and to answer.',
           now() + interval '2 minutes'
    from public.staff where is_admin and is_active and profile_id is distinct from new.reported_by;
    return null;
  end if;

  delete from public.messages                        -- nothing left for admins to answer
  where report_id = new.id and kind = 'absence_report' and sent_at is null;

  -- Nobody is told of what they decided themselves. An older decision, by someone else, must not go out either.
  if new.reported_by is null or new.reported_by is not distinct from new.decided_by then
    delete from public.messages where report_id = new.id and kind = 'absence_decision';
    return null;
  end if;

  days := to_char(new.first_day, 'FMDay FMDD FMMonth')
    || case when new.last_day > new.first_day then to_char(new.last_day, '" to "FMDay FMDD FMMonth') else '' end || '.';
  insert into public.messages (profile_id, student_id, report_id, kind, title, body, send_after)
  values (new.reported_by, new.student_id, new.id, 'absence_decision',
          child || case new.status when 'excused' then ': absence excused' else ': absence not excused' end,
          days || case new.status when 'excused' then '' else ' If you have a question, please contact the school.' end,
          now() + interval '2 minutes')
  on conflict (report_id, profile_id, kind) do update
    set title = excluded.title, body = excluded.body, send_after = excluded.send_after,
        sent_at = null, attempts = 0, last_error = null;
  return null;
end;
$$;
revoke execute on function private.queue_report_notices() from public, anon, authenticated;

create trigger queue_report_notices_new
after insert on public.absence_reports
for each row when (new.status = 'waiting') execute function private.queue_report_notices();

create trigger queue_report_notices_decided
after update of status on public.absence_reports
for each row when (new.status <> old.status) execute function private.queue_report_notices();
