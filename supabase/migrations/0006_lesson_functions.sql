-- What the lesson screens need besides save_recitation: deleting a lesson, and when each juz was last
-- heard. Both run with the caller's own rights.

-- Deleting a lesson ------------------------------------------------------------
-- One call removes the record and puts the deleted portion back as next, so a dropped connection can
-- never do only half. Sending it again, when the answer got lost, changes nothing more.

create function public.delete_recitation(
  p_student_id uuid,
  p_day        date,
  p_kind       public.recitation_kind,
  p_slot       smallint,
  p_put_back   jsonb default null           -- keys are next_portions column names; null = leave as is
) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  n public.next_portions := jsonb_populate_record(null::public.next_portions, p_put_back);
begin
  -- The access rules alone would delete nothing without a word, and the app would say "Deleted".
  if not private.can_manage_student(p_student_id) then
    raise exception 'Only this student''s teacher or an admin can delete a lesson.' using errcode = '42501';
  end if;

  delete from public.recitations
  where student_id = p_student_id and day = p_day and kind = p_kind and slot = p_slot;

  -- The daily record waits until nothing has changed for 15 minutes (section 5 of the spec). A deleted
  -- lesson leaves no time behind, so the student's other lessons of that day carry it.
  update public.recitations set updated_at = now() where student_id = p_student_id and day = p_day;

  -- Deleting a past record leaves what is next alone.
  if p_put_back is not null and p_day = private.school_today() then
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
end;
$$;

-- When each juz was last heard -----------------------------------------------------
-- Worked out from the recorded dhor and juz tests, never asked for. For every student of a class, or
-- for one of them, the last two times each juz was heard, up to a day: two, so that the one being
-- corrected can be left out. One row for each student, because the API sends at most 1000 rows.

create function public.juz_heard(p_class_id uuid, p_day date, p_student_id uuid default null)
returns table (student_id uuid, heard jsonb)
language sql stable security invoker set search_path = '' as $$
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
create index on public.recitations (student_id, juz, day desc) where kind in ('dhor', 'juz_test');

revoke execute on function
  public.delete_recitation(uuid, date, public.recitation_kind, smallint, jsonb),
  public.juz_heard(uuid, date, uuid)
from public, anon, authenticated;
grant execute on function
  public.delete_recitation(uuid, date, public.recitation_kind, smallint, jsonb),
  public.juz_heard(uuid, date, uuid)
to authenticated;
