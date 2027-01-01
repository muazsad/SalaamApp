// What the lesson screens load and save. The rules in the database decide who may: a teacher of the
// student's class, or an admin.
//
// A teacher whose own child is in another class may read that child too, as any parent may. So always
// ask by class, and only for one of their own classes. `npm run lessons:test` checks this file against
// a real database.
//
// Everything that saves can be sent again without harm, because an answer can get lost on the way back.
// Someone else may have changed the lesson in between, so a save has a number of its own (`saveId`), and
// a deletion names the record by its id. The database does neither of them twice.

import { z } from 'zod';

import { getComing } from '@/features/attendance/api';
import { absenceAlert } from '@/features/messages/rules';
import type { Day } from '@/lib/dates';
import { rows, supabase } from '@/lib/supabase';

import { NotYourStudent } from './problems';
import type { ClassDay, Heard, SaveInput, Student } from './types';
import type { NextPortion } from './wording';

const PORTION = 'kind, slot, juz, start_surah, start_ayah, end_surah, end_ayah, page_from, page_to, quarters';
const Times = z.array(z.object({ recitation_id: z.uuid(), juz: z.number(), day: z.iso.date() }));

/**
 * Everyone in a class in order of name, with what was recorded that day and what is next now. Or one
 * of them, when a student is named.
 */
export async function getClassDay({ classId, day, today, timeZone }: ClassDay, studentId?: string): Promise<Student[]> {
  // The recitations are asked for twice, so each time under a name of its own. A filter on the plain name
  // "recitations" would land on the wrong one of the two, without an error.
  const students = supabase
    .from('students')
    .select(
      `id, full_name,
       student_setup(lines_per_page, current_juz, surah_order),
       finished_juz(juz),
       attendance(status),
       absence_reports(status, reported_by),
       messages(profile_id, send_after, sent_at, attempts, last_error, after_correction),
       on_day:recitations(id, day, ends_partway, lines, result, note, recitation_mistakes(mistakes), ${PORTION}),
       next_portions(is_repeat, due_on, ${PORTION}),
       last_para:recitations(juz, page_from, page_to)`,
    )
    .eq('class_id', classId)
    .or(`left_on.is.null,left_on.gt.${day}`)
    .eq('attendance.day', day)
    .lte('absence_reports.first_day', day)
    .gte('absence_reports.last_day', day)
    .eq('messages.day', day)
    .eq('messages.kind', 'absence')
    .eq('on_day.day', day)
    .eq('last_para.kind', 'sabaq_para')
    .lt('last_para.day', day)
    .order('day', { referencedTable: 'last_para', ascending: false })
    .limit(1, { referencedTable: 'last_para' });
  const [found, heard, coming] = await Promise.all([
    studentId === undefined ? students : students.eq('id', studentId),
    supabase.rpc('juz_heard', { p_class_id: classId, p_day: day, p_student_id: studentId }),
    getComing(classId, day),
  ]);
  const times = new Map<string, Heard[]>(rows(heard).map((one) => [one.student_id, Times.parse(one.heard)]));
  return rows(found)
    .map(({ student_setup: setup, attendance, absence_reports, messages, on_day, next_portions, last_para: [para], finished_juz, ...student }): Student => ({
      ...student,
      ...coming(student.id),
      lines_per_page: setup?.lines_per_page ?? null,
      current_juz: setup?.current_juz ?? null,
      surah_order: setup?.surah_order === 'backward' ? 'backward' : 'forward',
      finished_juz: finished_juz.map(({ juz }) => juz),
      attendance: attendance[0]?.status ?? null,
      // Nobody is told about an earlier day, so there is nothing to say about it either.
      alert: attendance[0]?.status === 'absent' && day === today ? absenceAlert(messages, timeZone, absence_reports.map(({ reported_by }) => reported_by)) : null,
      reported: absence_reports.some(({ status }) => status !== 'not_excused'),
      recitations: on_day.map(({ recitation_mistakes, ...one }) => ({ ...one, mistakes: recitation_mistakes?.mistakes ?? null })),
      next: next_portions,
      heard: times.get(student.id) ?? [],
      last_para: para && para.juz !== null && para.page_from !== null && para.page_to !== null
        ? { kind: 'sabaq_para', juz: para.juz, page_from: para.page_from, page_to: para.page_to }
        : null,
    }))
    .sort((a, b) => a.full_name.localeCompare(b.full_name));
}

const NOT_ALLOWED = '42501';
const GONE = '23503'; // the student was deleted

/** Fails when the database refused, or when no answer came. */
async function done(request: PromiseLike<{ error: (Error & { code?: string }) | null }>): Promise<void> {
  const { error } = await request;
  if (error?.code === NOT_ALLOWED || error?.code === GONE) throw new NotYourStudent(error.message);
  if (error) throw error;
}

/**
 * Saving the same student, day, kind and slot again replaces the first save. Only with the same `saveId`
 * it does nothing: that is the same save, sent again.
 */
export const saveRecitation = ({ p_mistakes, p_note, p_next, ...input }: SaveInput, saveId: string): Promise<void> =>
  done(
    supabase.rpc('save_recitation', {
      ...input,
      p_mistakes: p_mistakes as number, // null means not counted. The generated types leave the null out.
      p_note: p_note ?? undefined,
      p_next: p_next ?? undefined,
      p_save_id: saveId,
    }),
  );

/** `putBack` becomes what is next, when the record is today's. */
export const deleteRecitation = (studentId: string, recitationId: string, putBack: NextPortion | null): Promise<void> =>
  done(supabase.rpc('delete_recitation', { p_student_id: studentId, p_recitation_id: recitationId, p_put_back: putBack ?? undefined }));

export const bookJuzTest = (studentId: string, { juz, quarters, is_repeat, due_on }: NextPortion): Promise<void> =>
  done(supabase.from('next_portions').upsert({ student_id: studentId, kind: 'juz_test', slot: 1, juz, quarters, is_repeat: is_repeat ?? false, due_on }));

/** From now on the student has one dhor a day again. */
export const removeSecondDhor = (studentId: string): Promise<void> =>
  done(supabase.from('next_portions').delete().eq('student_id', studentId).eq('kind', 'dhor').eq('slot', 2));

/** Adds a finished juz and sets the one to start next, which is null when none is left. */
export async function finishJuz(studentId: string, day: Day, juz: number, nextJuz: number | null): Promise<void> {
  await done(
    supabase
      .from('finished_juz')
      .upsert({ student_id: studentId, juz, finished_on: day }, { onConflict: 'student_id,juz', ignoreDuplicates: true }),
  );
  if (nextJuz === null) return;
  // Asks for the row back: an update that the rules do not allow changes nothing, and gives no error.
  await done(supabase.from('student_setup').update({ current_juz: nextJuz }).eq('student_id', studentId).select('student_id').single());
}
