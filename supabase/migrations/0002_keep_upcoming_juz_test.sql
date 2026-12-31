-- Filling in or correcting a juz test for a past day used to delete the booking for the student's
-- next test. Section 3 of the spec says that a past day must not touch what is next.
--
-- The only change from 0001 is the part about juz tests. Replacing a function keeps its grants.

create or replace function public.save_recitation(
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
