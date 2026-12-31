// What the students list and the student page are given. Staff only: unlike the parent screens, these
// hold mistake counts. The names are the database's own column names.

import type { AttendanceStatus } from '@/features/attendance/status';
import type { Lesson, Next, Progress, Week } from '@/features/children/types';
import type { SurahOrder } from '@/features/recitations/next';
import type { AbsenceAlert } from '@/features/recitations/types';
import type { Day } from '@/lib/dates';

export type SchoolClass = { id: string; name: string };

/** The school as this member of staff sees it: their own classes, or all of them for an admin. */
export type School = { time_zone: string; school_days: number[]; study_days_per_year: number; classes: SchoolClass[] };

export type ListedStudent = {
  id: string;
  full_name: string;
  class_id: string;
  /** Null until the student has been set up. */
  current_juz: number | null;
  /** Today's. Null until attendance is taken. */
  attendance: AttendanceStatus | null;
  /** How telling the parents went, for a student who is absent today. */
  alert: AbsenceAlert | null;
};

export type Setup = {
  /** Null for another print, whose lines cannot be estimated. */
  lines_per_page: number | null;
  /** The publisher, such as "Taj Company". */
  print_name: string | null;
  current_juz: number;
  surah_order: SurahOrder;
};

/** Null means the teacher did not count, which is not zero. */
type Counted = { mistakes: number | null };

export type StudentDetails = Pick<Progress, 'finished'> & {
  setup: Setup | null;
  tests: (Progress['tests'][number] & Counted)[];
  booked: Next | null;
  /** Of the last four weeks, for the pace. */
  sabaqs: Progress['sabaqs'];
  attendance: { day: Day; status: AttendanceStatus }[];
};

export type StaffLesson = Lesson & Counted & { lines: number | null };
export type StaffWeek = Pick<Week, 'attendance'> & { lessons: StaffLesson[] };
