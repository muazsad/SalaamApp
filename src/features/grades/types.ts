// What the grade screens are given, for staff and for parents. The names are the database's own column names.

import type { Day } from '@/lib/dates';

/** The three numbers of a grade. Null means that nothing was entered, which is not zero. */
export type Numbers = { grade: number | null; percent_complete: number | null; missing_work: number | null };
export type Box = keyof Numbers;

/** What was entered for one school class on one day. */
export type Grade = Numbers & { id: string; day: Day };

/** A school class that one student takes, such as math, with the student's grades. */
export type Course = {
  id: string;
  name: string;
  /** The newest first, and no more than the last sixty. */
  grades: Grade[];
  /** For each number the last two days on which it was entered: two, so that today's can be left out. */
  known: Record<Box, { value: number; day: Day }[]>;
};

/** A last grade that is under the limit, for admins. */
export type LowGrade = { student_id: string; course_id: string; course: string; grade: number; day: Day };
