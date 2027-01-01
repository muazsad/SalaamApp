// Loads and saves the attendance of one class on one day. The database decides who may: a teacher of
// the class, or an admin. It also notes who marked each student, and queues the alerts for an absence.

import type { Day } from '@/lib/dates';
import { rows, supabase } from '@/lib/supabase';

import type { AttendanceToSave, RollRow } from './status';

const ONE_PER_DAY = 'student_id,day';

/** Everyone in the class on that day, in order of name. */
export async function getRoll(classId: string, day: Day): Promise<RollRow[]> {
  const students = rows(
    await supabase
      .from('students')
      .select('id, full_name, attendance(status)')
      .eq('class_id', classId)
      .or(`left_on.is.null,left_on.gt.${day}`)
      .eq('attendance.day', day),
  );
  return students
    .map(({ attendance, ...student }) => ({ ...student, status: attendance[0]?.status ?? null }))
    .sort((a, b) => a.full_name.localeCompare(b.full_name));
}

/**
 * The untouched students go first. If the connection drops in between, the marked ones still have no
 * attendance, and the class still counts as not taken. Saving again repeats both without harm.
 */
export async function saveAttendance(day: Day, { assumedPresent, marked }: AttendanceToSave): Promise<void> {
  if (assumedPresent.length > 0) {
    const { error } = await supabase
      .from('attendance')
      .upsert(assumedPresent.map((student_id) => ({ student_id, day, status: 'present' as const })), { onConflict: ONE_PER_DAY, ignoreDuplicates: true });
    if (error) throw error;
  }
  if (marked.length > 0) {
    const { error } = await supabase
      .from('attendance')
      .upsert(marked.map(({ id, status }) => ({ student_id: id, day, status })), { onConflict: ONE_PER_DAY });
    if (error) throw error;
  }
}
