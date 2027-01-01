// What a teacher or an admin reads and changes about the students of their own classes. The rules in
// the database decide what is allowed.
//
// A teacher whose own child is in another class may read that child too, as any parent may. So always
// ask by class, and open a student's page only for someone in the list. `npm run staff:test` checks
// this in what the server really sends.

import { getUserId } from '@/features/auth/api';
import { absenceAlert } from '@/features/messages/rules';
import type { Day } from '@/lib/dates';
import { NotYourStudent } from '@/features/recitations/problems';
import { rows, supabase } from '@/lib/supabase';

import type { SetupToSave } from './setup';
import type { ListedStudent, School, StaffWeek, StudentDetails } from './types';

const PORTION = 'kind, juz, start_surah, start_ayah, end_surah, end_ayah, ends_partway, page_from, page_to, quarters';

export async function getSchool(): Promise<School> {
  const staffId = await getUserId();
  if (staffId === null) throw new Error('Nobody is signed in.');
  const [settings, staff] = await Promise.all([
    supabase.from('school_settings').select('time_zone, school_days, study_days_per_year').single(),
    supabase.from('staff').select('is_admin, class_teachers(class:classes(id, name))').eq('profile_id', staffId).single(),
  ]);
  const { is_admin, class_teachers } = rows(staff);
  const classes = is_admin ? rows(await supabase.from('classes').select('id, name')) : class_teachers.map((one) => one.class);
  return { ...rows(settings), classes: classes.sort((a, b) => a.name.localeCompare(b.name)) };
}

/** The students who are at the school now, in order of name. */
export async function getStudents(classIds: string[], today: Day, timeZone: string): Promise<ListedStudent[]> {
  const students = rows(
    await supabase
      .from('students')
      .select('id, full_name, class_id, student_setup(current_juz), attendance(status), absence_reports(reported_by), messages(profile_id, send_after, sent_at, attempts, last_error, after_correction)')
      .in('class_id', classIds)
      .or(`left_on.is.null,left_on.gt.${today}`)
      .eq('attendance.day', today)
      .eq('messages.day', today)
      .eq('messages.kind', 'absence')
      .lte('absence_reports.first_day', today)
      .gte('absence_reports.last_day', today),
  );
  return students
    .map(({ student_setup, attendance: [marked], messages, absence_reports, ...student }) => ({
      ...student,
      current_juz: student_setup?.current_juz ?? null,
      attendance: marked?.status ?? null,
      alert: marked?.status === 'absent' ? absenceAlert(messages, timeZone, absence_reports.map(({ reported_by }) => reported_by)) : null,
    }))
    .sort((a, b) => a.full_name.localeCompare(b.full_name));
}

/** Everything on the student page but the history. */
export async function getDetails(studentId: string, paceSince: Day): Promise<StudentDetails> {
  const [setup, finished, tests, booked, sabaqs, attendance] = await Promise.all([
    supabase.from('student_setup').select('lines_per_page, print_name, current_juz, surah_order').eq('student_id', studentId).maybeSingle(),
    supabase.from('finished_juz').select('juz, finished_on').eq('student_id', studentId),
    supabase
      .from('recitations')
      .select(`id, day, result, ${PORTION}, recitation_mistakes(mistakes)`)
      .eq('student_id', studentId)
      .eq('kind', 'juz_test')
      .order('day', { ascending: false }),
    supabase
      .from('next_portions')
      .select('kind, slot, juz, start_surah, start_ayah, end_surah, end_ayah, page_from, page_to, quarters, is_repeat, due_on')
      .eq('student_id', studentId)
      .eq('kind', 'juz_test')
      .maybeSingle(),
    supabase.from('recitations').select('day, lines, result').eq('student_id', studentId).eq('kind', 'sabaq').gte('day', paceSince),
    supabase.from('attendance').select('day, status, arrived_at').eq('student_id', studentId).gte('day', paceSince),
  ]);
  // These two may be missing: a new student has no set-up, and most have no test booked.
  if (setup.error) throw setup.error;
  if (booked.error) throw booked.error;
  return {
    setup: setup.data && { ...setup.data, surah_order: setup.data.surah_order === 'backward' ? 'backward' : 'forward' },
    finished: rows(finished),
    tests: rows(tests).map(({ recitation_mistakes, ...test }) => ({ ...test, mistakes: recitation_mistakes?.mistakes ?? null })),
    booked: booked.data,
    sabaqs: rows(sabaqs),
    attendance: rows(attendance),
  };
}

/** Everything recorded from one day to another. Both days are included. */
export async function getWeek(studentId: string, from: Day, to: Day): Promise<StaffWeek> {
  const [recitations, attendance, staff] = await Promise.all([
    supabase
      .from('recitations')
      .select(`id, day, slot, lines, result, note, recorded_by, ${PORTION}, recitation_mistakes(mistakes)`)
      .eq('student_id', studentId)
      .gte('day', from)
      .lte('day', to),
    supabase.from('attendance').select('day, status, arrived_at').eq('student_id', studentId).gte('day', from).lte('day', to),
    // Asked for apart from the recitations: teachers cannot read the profiles that lie between them.
    supabase.from('staff').select('profile_id, display_name'),
  ]);
  const names = new Map(rows(staff).map(({ profile_id, display_name }) => [profile_id, display_name]));
  return {
    lessons: rows(recitations).map(({ recorded_by, recitation_mistakes, ...lesson }) => ({
      ...lesson,
      mistakes: recitation_mistakes?.mistakes ?? null,
      teacher: (recorded_by !== null && names.get(recorded_by)) || null,
    })),
    attendance: rows(attendance),
  };
}

/**
 * The finished juz go first and the set-up last. If the connection drops in between, a new student
 * still counts as not set up. Saving again repeats all of it without harm.
 */
export async function saveSetup(studentId: string, today: Day, { setup, changes, finished, notFinished }: SetupToSave): Promise<void> {
  if (finished.length > 0) {
    const { error } = await supabase
      .from('finished_juz')
      .upsert(finished.map((juz) => ({ student_id: studentId, juz, finished_on: today })), { onConflict: 'student_id,juz', ignoreDuplicates: true });
    if (error) throw error;
  }
  if (notFinished.length > 0) {
    const { error } = await supabase.from('finished_juz').delete().eq('student_id', studentId).in('juz', notFinished);
    if (error) throw error;
  }
  if (setup) {
    const added = rows(await supabase.from('student_setup').upsert({ student_id: studentId, ...setup }, { ignoreDuplicates: true }).select('student_id'));
    if (added.length > 0) return;
    // Someone else has set the student up since this page was opened. What was not touched here stays as they chose.
  }
  // Also without any changes, with the id it has already: no rows back means that this person may not change it.
  const changed = rows(await supabase.from('student_setup').update({ student_id: studentId, ...changes }).eq('student_id', studentId).select('student_id'));
  if (changed.length === 0) throw new NotYourStudent('This student is not in one of your classes.');
}
