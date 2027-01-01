-- Announcements to parents (section 19 of docs/SPEC.md). An admin writes them, and parents read them in the app.

create table public.announcements (
  id        uuid primary key,                       -- made by the app, so that the same one is not posted twice
  text      text not null check (length(trim(text)) between 1 and 1000),
  class_ids uuid[] check (cardinality(class_ids) between 1 and 200 and array_position(class_ids, null) is null),  -- null is for everyone
  posted_on date not null default private.school_today(),
  posted_at timestamptz not null default now()
);
create index on public.announcements (posted_at desc);

alter table public.announcements enable row level security;
revoke all on public.announcements from public, anon, authenticated;
grant  all on public.announcements to service_role;
grant select, delete on public.announcements to authenticated;
grant insert (id, text, class_ids), update (text, class_ids) on public.announcements to authenticated;

-- Parents ask with my_announcements, which also says which ones they have read.
create policy "only admins" on public.announcements for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- Who has read what. Written and read only by the two functions below.
create table public.announcement_reads (
  announcement_id uuid not null references public.announcements on delete cascade,
  profile_id      uuid not null references public.profiles on delete cascade,
  read_at         timestamptz not null default now(),
  primary key (announcement_id, profile_id)
);
create index on public.announcement_reads (profile_id);

alter table public.announcement_reads enable row level security;
revoke all on public.announcement_reads from public, anon, authenticated;
grant  all on public.announcement_reads to service_role;

-- The latest ones for the person who asks, as a parent: for everyone, or for a class of a child of theirs who is
-- at the school now. An admin who is a parent gets the same as any other parent.
create function private.my_announcements()
returns table (
  id        uuid,
  text      text,
  classes   text[],        -- null for everyone. Otherwise only the classes of their own children
  posted_on date,
  is_new    boolean        -- not read, and not older than two weeks
)
language sql stable security definer set search_path = '' as $$
  with mine as (
    select distinct c.id, c.name
    from public.guardians g
    join public.students s on s.id = g.student_id
    join public.classes c on c.id = s.class_id
    where g.profile_id = (select auth.uid()) and (s.left_on is null or s.left_on > private.school_today())
  )
  select a.id, a.text,
         case when a.class_ids is not null then array(select m.name from mine m where m.id = any (a.class_ids) order by m.name) end,
         a.posted_on,
         a.posted_on > private.school_today() - 14
           and not exists (select from public.announcement_reads r where r.announcement_id = a.id and r.profile_id = (select auth.uid()))
  from public.announcements a
  where exists (select from mine m where a.class_ids is null or m.id = any (a.class_ids))
  order by a.posted_at desc, a.id
  limit 50;
$$;

-- A second time does nothing. Neither does one that is gone, or was never for them.
create function private.read_announcement(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.announcement_reads (announcement_id, profile_id)
  select m.id, auth.uid() from private.my_announcements() m where m.id = p_id
  on conflict do nothing;
$$;

create function public.my_announcements()
returns table (id uuid, text text, classes text[], posted_on date, is_new boolean)
language sql stable security invoker set search_path = '' as $$
  select * from private.my_announcements();
$$;
create function public.read_announcement(p_id uuid) returns void
language sql security invoker set search_path = '' as $$
  select private.read_announcement(p_id);
$$;

revoke execute on function
  private.my_announcements(), public.my_announcements(),
  private.read_announcement(uuid), public.read_announcement(uuid)
from public, anon, authenticated;
grant execute on function
  private.my_announcements(), public.my_announcements(),
  private.read_announcement(uuid), public.read_announcement(uuid)
to authenticated;
