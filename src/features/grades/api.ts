// What the grade screens load and save, for staff and for parents. The rules in the database decide who may:
// parents read the grades of their own children, and teachers enter those of their own class.
//
// A teacher whose own child is in another class may read that child too, as any parent may. So the staff
// screens only ask for a student who is in their own list. `npm run grades:test` checks this file against a
// real database.
//
// A save and a deletion can be sent again without harm, because an answer can get lost on the way back. See
// features/recitations/api.ts, which works the same way.

import { NotYourStudent } from '@/features/recitations/problems';
import { rows, supabase } from '@/lib/supabase';

import { NothingLeft, NotTaken } from './problems';
import type { Box, Course, LowGrade, Numbers } from './types';

const KEPT = 60; // more than a school year, when a grade is entered every week

/** The school classes a student takes now, in order of name, each with its grades. */
export async function getCourses(studentId: string): Promise<Course[]> {
  // The grades are asked for four times, each time under a name of its own, and none of them is "grades": a
  // filter on that name would land on the wrong one, without an error.
  const of = (name: string) => `course.${name}`;
  const query = supabase
    .from('course_students')
    .select(
      `course:courses(
         id, name,
         recent:grades(id, day, grade, percent_complete, missing_work),
         last_grade:grades(day, value:grade),
         last_percent:grades(day, value:percent_complete),
         last_missing:grades(day, value:missing_work)
       )`,
    )
    .eq('student_id', studentId)
    .eq(of('recent.student_id'), studentId)
    .eq(of('last_grade.student_id'), studentId)
    .eq(of('last_percent.student_id'), studentId)
    .eq(of('last_missing.student_id'), studentId)
    .not(of('last_grade.grade'), 'is', null)
    .not(of('last_percent.percent_complete'), 'is', null)
    .not(of('last_missing.missing_work'), 'is', null);
  for (const [name, most] of [['recent', KEPT], ['last_grade', 2], ['last_percent', 2], ['last_missing', 2]] as const) {
    query.order('day', { referencedTable: of(name), ascending: false }).limit(most, { referencedTable: of(name) });
  }
  const known = (found: { day: string; value: number | null }[]) => found.flatMap(({ day, value }) => (value === null ? [] : [{ day, value }]));
  return rows(await query)
    .map(({ course: { recent, last_grade, last_percent, last_missing, ...course } }) => ({
      ...course,
      grades: recent,
      known: { grade: known(last_grade), percent_complete: known(last_percent), missing_work: known(last_missing) },
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Who is under 70, in order of name. What the limit is, the database decides, and it answers only an admin. */
export const getLowGrades = async (): Promise<LowGrade[]> => rows(await supabase.rpc('low_grades'));

const PROBLEMS: Record<string, new (message: string) => Error> = {
  '42501': NotYourStudent,
  CP002: NotTaken, // migration 0009
  '23514': NothingLeft,
};

/** Fails when the database refused, or when no answer came. */
async function done(request: PromiseLike<{ error: (Error & { code?: string }) | null }>): Promise<void> {
  const { error } = await request;
  if (!error) return;
  const Problem = PROBLEMS[error.code ?? ''];
  throw Problem ? new Problem(error.message) : error;
}

/** Only what was changed. A number that is not named stays as it is, and null takes it away. */
export type GradeInput = { studentId: string; courseId: string; changes: Partial<Record<Box, Numbers[Box]>> };

/** Saves today's grade. What day that is, the server decides. With the same `saveId` again it does nothing. */
export const saveGrade = ({ studentId, courseId, changes }: GradeInput, saveId: string): Promise<void> =>
  done(supabase.rpc('save_grade', { p_student_id: studentId, p_course_id: courseId, p_changes: changes, p_save_id: saveId }));

/** Only one of today. Deleting it a second time does nothing. */
export const deleteGrade = (studentId: string, gradeId: string): Promise<void> =>
  done(supabase.rpc('delete_grade', { p_student_id: studentId, p_grade_id: gradeId }));
