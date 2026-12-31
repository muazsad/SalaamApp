-- supabase/migrations/0001_initial.sql

create schema if not exists private;  -- helper functions live here, out of reach of the API

create type public.recitation_kind   as enum ('sabaq', 'sabaq_para', 'dhor', 'juz_test');
create type public.recitation_result as enum ('good', 'mistakes', 'fail');  -- green, yellow, red
create type public.attendance_status as enum ('present', 'late', 'absent', 'excused');
create type public.message_kind      as enum ('daily_record', 'absence_review', 'absence', 'absence_correction');
  -- absence_review goes to admins, the others to parents

-- People ---------------------------------------------------------------------

create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null check (length(trim(full_name)) between 1 and 100),
  email      text unique,                          -- needed to sign in
  phone      text unique check (phone ~ '^\+[1-9][0-9]{7,14}$'),  -- for texts, e.g. +14135550123
  sms_agreed_at timestamptz,                       -- null = never text this person
  created_at timestamptz not null default now(),
  check (email is not null or phone is not null)
);

-- A row in staff makes someone a teacher or admin. A row in guardians makes
-- someone a parent. One person can be both.
create table public.staff (
  profile_id   uuid primary key references public.profiles (id) on delete cascade,
  display_name text not null,                      -- what parents see, e.g. "Ustadh Kareem"
  is_admin     boolean not null default false,
  is_active    boolean not null default true
);

create table public.classes (
  id   uuid primary key default gen_random_uuid(),
  name text not null unique
);

create table public.class_teachers (
  class_id   uuid not null references public.classes (id) on delete cascade,
  teacher_id uuid not null references public.staff (profile_id) on delete cascade,
  primary key (class_id, teacher_id)
);
create index on public.class_teachers (teacher_id);

create table public.students (                     -- looked after by admins
  id         uuid primary key default gen_random_uuid(),
  full_name  text not null check (length(trim(full_name)) between 1 and 100),
  class_id   uuid not null references public.classes (id) on delete restrict,
  left_on    date,
  created_at timestamptz not null default now()
);
create index on public.students (class_id);

create table public.guardians (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  primary key (profile_id, student_id)
);
create index on public.guardians (student_id);

-- Hifdh ----------------------------------------------------------------------

create table public.student_setup (                -- looked after by the teacher
  student_id     uuid primary key references public.students (id) on delete cascade,
  lines_per_page smallint check (lines_per_page in (9, 13, 14, 15, 16, 17)),  -- null = another print
  print_name     text,                             -- publisher, e.g. "Taj Company"
  current_juz    smallint not null check (current_juz between 1 and 30),
  surah_order    text not null default 'forward' check (surah_order in ('forward', 'backward'))
);

create table public.finished_juz (
  student_id  uuid not null references public.students (id) on delete cascade,
  juz         smallint not null check (juz between 1 and 30),
  finished_on date not null,
  primary key (student_id, juz)
);

create table public.attendance (
  student_id uuid not null references public.students (id) on delete cascade,
  day        date not null,
  status     public.attendance_status not null,
  marked_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  marked_at  timestamptz not null default now(),
  primary key (student_id, day)
);

create table public.recitations (
  id           uuid primary key default gen_random_uuid(),
  student_id   uuid not null references public.students (id) on delete cascade,
  day          date not null,
  kind         public.recitation_kind not null,
  slot         smallint not null default 1 check (slot between 1 and 4),  -- dhor 1, dhor 2
  juz          smallint check (juz between 1 and 30),
  start_surah  smallint check (start_surah between 1 and 114),
  start_ayah   smallint check (start_ayah between 1 and 286),
  end_surah    smallint check (end_surah between 1 and 114),
  end_ayah     smallint check (end_ayah between 1 and 286),
  ends_partway boolean not null default false,     -- stopped inside the last ayah
  lines        smallint check (lines between 1 and 500),
  page_from    smallint check (page_from between 1 and 2000),
  page_to      smallint check (page_to between 1 and 2000),
  quarters     smallint[],
  result       public.recitation_result not null,
  note         text check (length(note) <= 500),   -- parents can read this
  recorded_by  uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (student_id, day, kind, slot),
  constraint only_dhor_has_slots check (kind = 'dhor' or slot = 1),
  constraint portion_fits_kind check (coalesce(
    case kind
      when 'sabaq' then
        start_surah is not null and start_ayah is not null
        and end_surah is not null and end_ayah is not null and lines is not null
      when 'sabaq_para' then
        juz is not null and page_from is not null and page_to >= page_from
      else  -- dhor and juz_test
        juz is not null and cardinality(quarters) between 1 and 4
        and quarters <@ array[1, 2, 3, 4]::smallint[]
    end, false))
);

-- Kept apart from recitations so that parents can never read it.
-- No row means the teacher did not count, which is not the same as zero.
create table public.recitation_mistakes (
  recitation_id uuid primary key references public.recitations (id) on delete cascade,
  mistakes      smallint not null check (mistakes between 0 and 999)
);

create table public.next_portions (                -- one current "next" per kind and slot
  student_id  uuid not null references public.students (id) on delete cascade,
  kind        public.recitation_kind not null,
  slot        smallint not null default 1 check (slot between 1 and 4),
  juz         smallint check (juz between 1 and 30),
  start_surah smallint check (start_surah between 1 and 114),
  start_ayah  smallint check (start_ayah between 1 and 286),
  end_surah   smallint check (end_surah between 1 and 114),
  end_ayah    smallint check (end_ayah between 1 and 286),
  page_from   smallint check (page_from between 1 and 2000),
  page_to     smallint check (page_to between 1 and 2000),  -- null = up to the latest sabaq
  quarters    smallint[],
  is_repeat   boolean not null default false,
  due_on      date,                                -- only juz tests are given a date
  updated_at  timestamptz not null default now(),
  primary key (student_id, kind, slot)
);

-- Messages -------------------------------------------------------------------

create table public.push_tokens (
  token      text primary key,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  updated_at timestamptz not null default now()
);
create index on public.push_tokens (profile_id);

create table public.messages (                     -- the outbox: written first, then sent
  id         bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  day        date not null,
  kind       public.message_kind not null,
  title      text not null,
  body       text not null,
  send_after timestamptz not null default now(),
  sent_at    timestamptz,
  attempts   smallint not null default 0,
  last_error text,
  unique (profile_id, student_id, day, kind)       -- nobody is sent the same thing twice
);
create index on public.messages (send_after) where sent_at is null;

create table public.push_tickets (                 -- used to find phones that no longer exist
  id         text primary key,
  token      text not null,
  created_at timestamptz not null default now()
);

create table public.school_settings (
  id                  boolean primary key default true check (id),  -- only one row can exist
  school_name         text not null,
  time_zone           text not null,                                -- e.g. "America/New_York"
  school_days         smallint[] not null default '{1,2,3,4,6}',    -- 1 = Monday
  daily_message_at    time not null default '17:00',
  absence_alert_minutes smallint not null default 60 check (absence_alert_minutes between 2 and 240),
  study_days_per_year smallint not null default 200 check (study_days_per_year between 1 and 366)
);

-- Who is asking? -------------------------------------------------------------

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.staff
    where profile_id = (select auth.uid()) and is_admin and is_active
  );
$$;

create function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.staff
    where profile_id = (select auth.uid()) and is_active
  );
$$;

-- Admins, and active teachers of the student's class.
create function private.can_manage_student(p_student_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin() or exists (
    select 1
    from public.students s
    join public.class_teachers ct on ct.class_id = s.class_id
    join public.staff st on st.profile_id = ct.teacher_id
    where s.id = p_student_id
      and ct.teacher_id = (select auth.uid())
      and st.is_active
  );
$$;

-- The people above, and the student's own parents.
create function private.can_view_student(p_student_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_manage_student(p_student_id) or exists (
    select 1 from public.guardians
    where student_id = p_student_id and profile_id = (select auth.uid())
  );
$$;

create function private.can_manage_recitation(p_recitation_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_manage_student(
    (select student_id from public.recitations where id = p_recitation_id)
  );
$$;

create function private.school_today() returns date
language sql stable security definer set search_path = '' as $$
  select (now() at time zone (select time_zone from public.school_settings))::date;
$$;

-- Access rules ---------------------------------------------------------------

alter table public.profiles            enable row level security;
alter table public.staff               enable row level security;
alter table public.classes             enable row level security;
alter table public.class_teachers      enable row level security;
alter table public.students            enable row level security;
alter table public.guardians           enable row level security;
alter table public.student_setup       enable row level security;
alter table public.finished_juz        enable row level security;
alter table public.attendance          enable row level security;
alter table public.recitations         enable row level security;
alter table public.recitation_mistakes enable row level security;
alter table public.next_portions       enable row level security;
alter table public.push_tokens         enable row level security;
alter table public.messages            enable row level security;
alter table public.push_tickets        enable row level security;
alter table public.school_settings     enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant  all on all tables in schema public to service_role;
grant select on
  public.profiles, public.staff, public.classes, public.class_teachers, public.students,
  public.guardians, public.student_setup, public.finished_juz, public.attendance,
  public.recitations, public.recitation_mistakes, public.next_portions,
  public.push_tokens, public.messages, public.school_settings
to authenticated;
grant insert, update, delete on
  public.staff, public.classes, public.class_teachers, public.students, public.guardians,
  public.student_setup, public.finished_juz, public.attendance, public.recitations,
  public.recitation_mistakes, public.next_portions
to authenticated;
grant update on public.school_settings to authenticated;
grant delete on public.push_tokens to authenticated;
-- Only the server writes messages. push_tickets is for the server alone.

create policy "own profile, or admin" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));

create policy "everyone reads staff names" on public.staff for select to authenticated
  using (true);
create policy "admins write" on public.staff for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "staff read" on public.classes for select to authenticated
  using ((select private.is_staff()));
create policy "admins write" on public.classes for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "staff read" on public.class_teachers for select to authenticated
  using ((select private.is_staff()));
create policy "admins write" on public.class_teachers for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "teachers and parents read" on public.students for select to authenticated
  using (private.can_view_student(id));
create policy "admins write" on public.students for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "own links, or admin" on public.guardians for select to authenticated
  using (profile_id = (select auth.uid()) or (select private.is_admin()));
create policy "admins write" on public.guardians for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "teachers and parents read" on public.student_setup for select to authenticated
  using (private.can_view_student(student_id));
create policy "teachers write" on public.student_setup for all to authenticated
  using (private.can_manage_student(student_id)) with check (private.can_manage_student(student_id));

create policy "teachers and parents read" on public.finished_juz for select to authenticated
  using (private.can_view_student(student_id));
create policy "teachers write" on public.finished_juz for all to authenticated
  using (private.can_manage_student(student_id)) with check (private.can_manage_student(student_id));

create policy "teachers and parents read" on public.attendance for select to authenticated
  using (private.can_view_student(student_id));
create policy "teachers write" on public.attendance for all to authenticated
  using (private.can_manage_student(student_id)) with check (private.can_manage_student(student_id));

create policy "teachers and parents read" on public.recitations for select to authenticated
  using (private.can_view_student(student_id));
create policy "teachers write" on public.recitations for all to authenticated
  using (private.can_manage_student(student_id)) with check (private.can_manage_student(student_id));

create policy "teachers only" on public.recitation_mistakes for all to authenticated
  using (private.can_manage_recitation(recitation_id))
  with check (private.can_manage_recitation(recitation_id));

create policy "teachers and parents read" on public.next_portions for select to authenticated
  using (private.can_view_student(student_id));
create policy "teachers write" on public.next_portions for all to authenticated
  using (private.can_manage_student(student_id)) with check (private.can_manage_student(student_id));

create policy "own phones, or admin" on public.push_tokens for select to authenticated
  using (profile_id = (select auth.uid()) or (select private.is_admin()));
create policy "remove own phone" on public.push_tokens for delete to authenticated
  using (profile_id = (select auth.uid()));

create policy "teachers check alerts went out" on public.messages for select to authenticated
  using (private.can_manage_student(student_id));

create policy "everyone reads" on public.school_settings for select to authenticated
  using (true);
create policy "admins update" on public.school_settings for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- Saving a recitation --------------------------------------------------------
-- One call writes the record, the mistake count, attendance and what comes next,
-- so a dropped connection can never leave half a record. Saving the same student,
-- day, kind and slot again corrects the first save. Runs with the caller's rights.

create function public.save_recitation(
  p_student_id uuid,
  p_day        date,
  p_kind       public.recitation_kind,
  p_slot       smallint,
  p_portion    jsonb,                       -- keys are recitations column names
  p_mistakes   smallint,                    -- null = not counted
  p_result     public.recitation_result,
  p_note       text  default null,
  p_next       jsonb default null           -- keys are next_portions column names; null = leave as is
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  r public.recitations   := jsonb_populate_record(null::public.recitations, p_portion);
  n public.next_portions := jsonb_populate_record(null::public.next_portions, p_next);
  v_id uuid;
begin
  if p_day > private.school_today() then
    raise exception 'A recitation cannot be dated in the future.';
  end if;

  insert into public.recitations (
    student_id, day, kind, slot, juz, start_surah, start_ayah, end_surah, end_ayah,
    ends_partway, lines, page_from, page_to, quarters, result, note, recorded_by
  ) values (
    p_student_id, p_day, p_kind, p_slot, r.juz, r.start_surah, r.start_ayah, r.end_surah, r.end_ayah,
    coalesce(r.ends_partway, false), r.lines, r.page_from, r.page_to, r.quarters,
    p_result, nullif(trim(p_note), ''), auth.uid()
  )
  on conflict (student_id, day, kind, slot) do update set
    juz = excluded.juz,
    start_surah = excluded.start_surah, start_ayah = excluded.start_ayah,
    end_surah = excluded.end_surah, end_ayah = excluded.end_ayah,
    ends_partway = excluded.ends_partway, lines = excluded.lines,
    page_from = excluded.page_from, page_to = excluded.page_to, quarters = excluded.quarters,
    result = excluded.result, note = excluded.note,
    recorded_by = excluded.recorded_by, updated_at = now()
  returning id into v_id;

  if p_mistakes is null then
    delete from public.recitation_mistakes where recitation_id = v_id;
  else
    insert into public.recitation_mistakes (recitation_id, mistakes)
    values (v_id, p_mistakes)
    on conflict (recitation_id) do update set mistakes = excluded.mistakes;
  end if;

  -- Whoever recited was here. An absence already marked is left alone on purpose: a slip
  -- on the wrong student must never tell a parent that an absent child is at school.
  insert into public.attendance (student_id, day, status)
  values (p_student_id, p_day, 'present')
  on conflict do nothing;

  if p_kind = 'juz_test' then               -- the test has been taken, so clear its booking
    delete from public.next_portions where student_id = p_student_id and kind = 'juz_test';
  end if;

  if p_next is not null then
    insert into public.next_portions (
      student_id, kind, slot, juz, start_surah, start_ayah, end_surah, end_ayah,
      page_from, page_to, quarters, is_repeat, due_on
    ) values (
      p_student_id, p_kind, p_slot, n.juz, n.start_surah, n.start_ayah, n.end_surah, n.end_ayah,
      n.page_from, n.page_to, n.quarters, coalesce(n.is_repeat, false), n.due_on
    )
    on conflict (student_id, kind, slot) do update set
      juz = excluded.juz,
      start_surah = excluded.start_surah, start_ayah = excluded.start_ayah,
      end_surah = excluded.end_surah, end_ayah = excluded.end_ayah,
      page_from = excluded.page_from, page_to = excluded.page_to, quarters = excluded.quarters,
      is_repeat = excluded.is_repeat, due_on = excluded.due_on, updated_at = now();
  end if;

  return v_id;
end;
$$;

-- Absence alerts -------------------------------------------------------------
-- Queued by the database itself, so an alert always matches what was saved.
-- Admins hear after two minutes, parents after the school's own wait, so a mistake can
-- be corrected before any parent hears of it.
-- The last message a parent gets must always be the true one. attempts > 0 means the
-- sender has picked the message up, so it may already be on a parent's phone.

create function private.queue_absence_alert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  child text;
  wait  interval;
begin
  if new.day <> private.school_today()
     or (tg_op = 'UPDATE' and old.status = 'absent' and new.status = 'absent') then
    return new;
  end if;

  select full_name into child from public.students where id = new.student_id;

  if new.status = 'absent' then
    wait := make_interval(mins => coalesce(
      (select absence_alert_minutes from public.school_settings), 60));

    -- A correction nobody has seen can simply go.
    delete from public.messages
    where student_id = new.student_id and day = new.day
      and kind = 'absence_correction' and attempts = 0;

    -- Alert again if the last thing parents heard was a correction, or the alert was stopped.
    -- They may believe the child is at school, so this one does not wait the full time.
    insert into public.messages as m (profile_id, student_id, day, kind, title, body, send_after)
    select profile_id, new.student_id, new.day, 'absence',
           child || ' is absent today',
           'If you think this is a mistake, please contact the school.',
           now() + wait
    from public.guardians where student_id = new.student_id
    on conflict (profile_id, student_id, day, kind) do update
      set send_after = now() + interval '2 minutes', sent_at = null, attempts = 0, last_error = null
      where m.send_after = 'infinity' or exists (
        select 1 from public.messages c
        where c.profile_id = m.profile_id and c.student_id = m.student_id
          and c.day = m.day and c.kind = 'absence_correction'
      );

    delete from public.messages                      -- so a later correction can be queued
    where student_id = new.student_id and day = new.day and kind = 'absence_correction';

    insert into public.messages (profile_id, student_id, day, kind, title, body, send_after)
    select profile_id, new.student_id, new.day, 'absence_review',
           child || ' is marked absent',
           'If this is wrong, please correct it before parents are told.',
           now() + interval '2 minutes'
    from public.staff where is_admin and is_active
    on conflict do nothing;
  else
    delete from public.messages                      -- nothing left for admins to check
    where student_id = new.student_id and day = new.day and kind = 'absence_review';

    delete from public.messages                      -- nobody has seen it yet
    where student_id = new.student_id and day = new.day and kind = 'absence' and attempts = 0;

    update public.messages set send_after = 'infinity'   -- picked up already: never retry it
    where student_id = new.student_id and day = new.day and kind = 'absence' and sent_at is null;

    if new.status <> 'excused' then
      insert into public.messages (profile_id, student_id, day, kind, title, body)
      select profile_id, new.student_id, new.day, 'absence_correction',
             child || ' is at school',
             case new.status
               when 'late' then 'Arrived late today.'
               else 'The earlier absence message was a mistake.'
             end
      from public.messages
      where student_id = new.student_id and day = new.day and kind = 'absence'
      on conflict do nothing;
    end if;
  end if;
  return new;
end;
$$;

create trigger queue_absence_alert
after insert or update of status on public.attendance
for each row execute function private.queue_absence_alert();

-- Phones ---------------------------------------------------------------------
-- If a different person signs in on the same phone, the phone becomes theirs.

create function private.register_push_token(p_token text) returns void
language sql security definer set search_path = '' as $$
  insert into public.push_tokens (token, profile_id) values (p_token, (select auth.uid()))
  on conflict (token) do update set profile_id = excluded.profile_id, updated_at = now();
$$;

create function public.register_push_token(p_token text) returns void
language sql security invoker set search_path = '' as $$
  select private.register_push_token(p_token);
$$;

-- For the sender only. Hands out due messages, never the same one to two runs at once.
-- Anything not marked as sent comes back ten minutes later, five tries in all.
create function public.claim_due_messages(p_limit integer default 100)
returns setof public.messages
language sql security invoker set search_path = '' as $$
  update public.messages m
  set attempts = m.attempts + 1, send_after = now() + interval '10 minutes'
  where m.id in (
    select id from public.messages
    where sent_at is null and send_after <= now() and attempts < 5
    order by send_after
    limit p_limit
    for update skip locked
  )
  returning m.*;
$$;

-- Function access: nothing is callable unless it is listed here.
revoke execute on all functions in schema private from public;
revoke execute on all functions in schema public  from public, anon, authenticated;
grant usage on schema private to authenticated, service_role;
grant execute on function
  private.is_admin(), private.is_staff(), private.can_manage_student(uuid),
  private.can_view_student(uuid), private.can_manage_recitation(uuid),
  private.school_today(), private.register_push_token(text)
to authenticated, service_role;
grant execute on function
  public.save_recitation(uuid, date, public.recitation_kind, smallint, jsonb, smallint,
                         public.recitation_result, text, jsonb),
  public.register_push_token(text)
to authenticated;
grant execute on function public.claim_due_messages(integer) to service_role;
