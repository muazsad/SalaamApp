// What the parent screens are given. The names are the database's own column names.
// There is no field for mistakes here, and there must never be one: parents do not see the count.

import type { Day } from '@/lib/dates';

import type { NextPortion, Portion, Result } from '@/features/recitations/wording';

export type Child = {
  id: string;
  full_name: string;
  /** The day the child left the school, or null. */
  left_on: Day | null;
  /** The latest day with a lesson or an absence. Null when there is none yet. */
  latest: Day | null;
};

export type ParentHome = { time_zone: string; school_days: number[]; children: Child[] };

export type AttendanceStatus = 'present' | 'late' | 'absent' | 'excused';

export type Lesson = Portion & {
  id: string;
  day: Day;
  slot: number;
  result: Result;
  note: string | null;
  /** The display name of whoever recorded it. Null when that login no longer exists. */
  teacher: string | null;
};

export type Week = { lessons: Lesson[]; attendance: { day: Day; status: AttendanceStatus }[] };

export type Next = NextPortion & { slot: number };

export type JuzTest = Portion & { id: string; day: Day; result: Result };

export type Progress = {
  /** Null until the teacher has set the student up. */
  current_juz: number | null;
  finished: { juz: number; finished_on: Day }[];
  tests: JuzTest[];
  booked: Next | null;
  sabaqs: { day: Day; lines: number | null; result: Result }[];
};
