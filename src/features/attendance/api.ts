// Loads and saves the attendance of one class on one day. The database decides who may: a teacher of
// the class, or an admin. It also notes who marked each student, and queues the alerts for an absence.

import { z } from 'zod';

import type { Day } from '@/lib/dates';
import { rows, supabase } from '@/lib/supabase';

import type { AttendanceToSave, Coming, RollRow } from './status';

const ONE_PER_DAY = 'student_id,day';

const Comes = z.enum(['now', 'later', 'not_today']);

/** Gives who of a class comes on a day, and when. By the school's clock, not the phone's. */
export async function getComing(classId: string, day: Day): Promise<(studentId: string) => Coming> {
  const found = new Map(
    rows(await supabase.rpc('who_comes', { p_class_id: classId, p_day: day })).map(({ student_id, comes, starts_at }) => [student_id, { comes: Comes.parse(comes), starts_at }]),
  );
  return (studentId) => found.get(studentId) ?? { comes: 'now', starts_at: '' }; // added a moment ago
}

/** Everyone in the class on that day, in order of name. */
export async function getRoll(classId: string, day: Day): Promise<RollRow[]> {
  const [students, coming] = await Promise.all([
    supabase
      .from('students')
      .select('id, full_name, attendance(status, arrived_at), absence_reports(status, reason)')
      .eq('class_id', classId)
      .or(`left_on.is.null,left_on.gt.${day}`)
      .eq('attendance.day', day)
      .neq('absence_reports.status', 'not_excused')
      .lte('absence_reports.first_day', day)
      .gte('absence_reports.last_day', day),
    getComing(classId, day),
  ]);
  return rows(students)
    .map(({ attendance: [mark], absence_reports: [report], ...student }): RollRow => ({
      ...student,
      ...coming(student.id),
      ...(mark ?? { status: null, arrived_at: null }),
      reported: report ? { reason: report.reason, status: report.status === 'excused' ? 'excused' : 'waiting' } : null,
    }))
    .sort((a, b) => a.full_name.localeCompare(b.full_name));
}

/**
 * The untouched students go first. If the connection drops in between, the marked ones still have no
 * attendance, and the class still counts as not taken. Saving again repeats both without harm.
 */
export async function saveAttendance(day: Day, { assumedPresent, assumedAway, marked }: AttendanceToSave): Promise<void> {
  const untouched = [...assumedPresent.map((id) => ({ id, status: 'present' as const })), ...assumedAway];
  if (untouched.length > 0) {
    const { error } = await supabase
      .from('attendance')
      .upsert(untouched.map(({ id, status }) => ({ student_id: id, day, status })), { onConflict: ONE_PER_DAY, ignoreDuplicates: true });
    if (error) throw error;
  }
  if (marked.length > 0) {
    const { error } = await supabase
      .from('attendance')
      .upsert(marked.map(({ id, status, arrived_at = null }) => ({ student_id: id, day, status, arrived_at })), { onConflict: ONE_PER_DAY });
    if (error) throw error;
  }
}
