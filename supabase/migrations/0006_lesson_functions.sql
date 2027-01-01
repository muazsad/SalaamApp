-- What the lesson screens need: a save that counts once however often it is sent, deleting a lesson, and
-- when each juz was last heard. All three run with the caller's own rights.
--
-- The app sends a save or a deletion again when no answer came back. The first one may have arrived all
-- the same, and someone else may have changed the lesson since. Then the second one must do nothing.

-- Saving a lesson once ----------------------------------------------------------
-- Every press of Save has a number of its own, and Retry sends the same one. Out of reach of the API, like
-- everything in this schema, and nobody has rights on it: only the function below reads and writes it.

create table private.saves (
  id       uuid primary key,
  saved_at timestamptz not null default now()
);
alter table private.saves enable row level security;
revoke all on private.saves from public, anon, authenticated, service_role;
create index on private.saves (saved_at);

/** False when this save was done before. It is forgotten again when the rest of the save fails. */
create function private.is_new_save(p_save_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.saves where saved_at < now() - interval '7 days'; -- nobody presses Retry after a week
  insert into private.saves (id) values (p_save_id) on conflict do nothing;
  return found;
end;
$$;
revoke execute on function private.is_new_save(uuid) from public;
grant execute on function private.is_new_save(uuid) to authenticated;

-- The only change from 0002 is the last argument, and the few lines that use it. A function with another
-- argument is another function, so the old one goes, and the new one gets its grants below.

drop function public.save_recitation(uuid, date, public.recitation_kind, smallint, jsonb, smallint,
                                     public.recitation_result, text, jsonb);

create function public.save_recitation(
  p_student_id uuid,
  p_day        date,
  p_kind       public.recitation_kind,
  p_slot       smallint,
  p_portion    jsonb,                       -- keys are recitations column names
  p_mistakes   smallint,                    -- null = not counted
  p_result     public.recitation_result,
  p_note       text  default null,
  p_next       jsonb default null,          -- keys are next_portions column names; null = leave as is
  p_save_id    uuid  default null           -- the same one when the app sends the same save again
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

  -- Sent again because the answer got lost. It is saved already, and may have been corrected or deleted
  -- by someone else since, so it is not saved a second time.
  if p_save_id is not null and not private.is_new_save(p_save_id) then
    return (select id from public.recitations where student_id = p_student_id and day = p_day and kind = p_kind and slot = p_slot);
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

  -- The test has been taken, so clear its booking. A test saved for a past day only clears a
  -- booking that was due by that day: a later one is still to come.
  if p_kind = 'juz_test' then
    delete from public.next_portions
    where student_id = p_student_id and kind = 'juz_test'
      and (p_day = private.school_today() or due_on <= p_day);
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

-- Deleting a lesson ------------------------------------------------------------
-- One call removes the record and puts the deleted portion back as next, so a dropped connection can
-- never do only half. The record is named by its own id, which stays the same through corrections: a
-- lesson that was recorded after the deletion has another one, and is never touched.

create function public.delete_recitation(
  p_student_id    uuid,
  p_recitation_id uuid,
  p_put_back      jsonb default null        -- keys are next_portions column names; null = leave as is
) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  n    public.next_portions := jsonb_populate_record(null::public.next_portions, p_put_back);
  gone public.recitations;
begin
  -- The access rules alone would delete nothing without a word, and the app would say "Deleted".
  if not private.can_manage_student(p_student_id) then
    raise exception 'Only this student''s teacher or an admin can delete a lesson.' using errcode = '42501';
  end if;

  -- The whole day, always in the same order. Otherwise two people who delete different lessons of the
  -- same student at once would wait for each other, and one would get an error.
  perform from public.recitations
  where student_id = p_student_id
    and day = (select day from public.recitations where id = p_recitation_id and student_id = p_student_id)
  order by id
  for update;

  delete from public.recitations where id = p_recitation_id and student_id = p_student_id returning * into gone;
  if gone.id is null then
    return; -- it was deleted before, so what is next may belong to a newer lesson
  end if;

  -- The daily record waits until nothing has changed for 15 minutes (section 5 of the spec). A deleted
  -- lesson leaves no time behind, so the student's other lessons of that day carry it.
  update public.recitations set updated_at = now() where student_id = p_student_id and day = gone.day;

  -- Deleting a past record leaves what is next alone.
  if p_put_back is not null and gone.day = private.school_today() then
    insert into public.next_portions (
      student_id, kind, slot, juz, start_surah, start_ayah, end_surah, end_ayah,
      page_from, page_to, quarters, is_repeat, due_on
    ) values (
      p_student_id, gone.kind, gone.slot, n.juz, n.start_surah, n.start_ayah, n.end_surah, n.end_ayah,
      n.page_from, n.page_to, n.quarters, coalesce(n.is_repeat, false), n.due_on
    )
    on conflict (student_id, kind, slot) do update set
      juz = excluded.juz,
      start_surah = excluded.start_surah, start_ayah = excluded.start_ayah,
      end_surah = excluded.end_surah, end_ayah = excluded.end_ayah,
      page_from = excluded.page_from, page_to = excluded.page_to, quarters = excluded.quarters,
      is_repeat = excluded.is_repeat, due_on = excluded.due_on, updated_at = now();
  end if;
end;
$$;

-- When each juz was last heard -----------------------------------------------------
-- Worked out from the recorded dhor and juz tests, never asked for. For every student of a class, or
-- for one of them, the last two times each juz was heard, up to a day: two, so that the one being
-- corrected can be left out. One row for each student, because the API sends at most 1000 rows.

create function public.juz_heard(p_class_id uuid, p_day date, p_student_id uuid default null)
returns table (student_id uuid, heard jsonb)
language sql stable security invoker set search_path = '' set enable_bitmapscan = off as $$
  select s.id, jsonb_agg(jsonb_build_object('recitation_id', r.id, 'juz', r.juz, 'day', r.day) order by r.day desc, r.juz)
  from public.students s
  cross join generate_series(1, 30) as every (juz)
  cross join lateral (
    select one.id, one.juz, one.day
    from public.recitations one
    where one.student_id = s.id and one.juz = every.juz and one.kind in ('dhor', 'juz_test') and one.day <= p_day
    order by one.day desc
    limit 2
  ) as r
  where s.class_id = p_class_id and (p_student_id is null or s.id = p_student_id)
  group by s.id;
$$;

-- Keeps that quick when a class has years of lessons: it reads two rows for each juz, not all of them.
-- Without the setting above, the database sometimes collects all of them first (a bitmap scan), and asks
-- the access rules about each: 5 seconds for a class of 50 with two years of lessons, instead of 0.2.
create index on public.recitations (student_id, juz, day desc) where kind in ('dhor', 'juz_test');

revoke execute on function
  public.save_recitation(uuid, date, public.recitation_kind, smallint, jsonb, smallint,
                         public.recitation_result, text, jsonb, uuid),
  public.delete_recitation(uuid, uuid, jsonb),
  public.juz_heard(uuid, date, uuid)
from public, anon, authenticated;
grant execute on function
  public.save_recitation(uuid, date, public.recitation_kind, smallint, jsonb, smallint,
                         public.recitation_result, text, jsonb, uuid),
  public.delete_recitation(uuid, uuid, jsonb),
  public.juz_heard(uuid, date, uuid)
to authenticated;
