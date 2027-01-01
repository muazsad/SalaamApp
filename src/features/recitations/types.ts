// What the lesson screens are given. The names are the database's own column names.

import type { AttendanceStatus, Coming } from '@/features/attendance/status';
import type { Day } from '@/lib/dates';

import type { SabaqPara, SurahOrder } from './next';
import type { Kind, NextPortion, Portion, Result } from './wording';

/** One part of a student's lesson. Only dhor has a second slot. */
export type Part = { kind: Kind; slot: number };

export type Recitation = Portion & {
  id: string;
  day: Day;
  slot: number;
  lines: number | null;
  result: Result;
  note: string | null;
  /** Null means the teacher did not count, which is not zero. */
  mistakes: number | null;
};

/** How telling the parents about an absence went. */
export type AbsenceAlert = { state: 'waiting'; at: string } | { state: 'told' | 'reported' | 'not_reached' | 'nobody' };

/** One time that a juz was heard, in a dhor or a juz test. */
export type Heard = { recitation_id: string; juz: number; day: Day };

/** Which class on which day, and what the clock at the school says. */
export type ClassDay = { classId: string; day: Day; today: Day; timeZone: string };

/** One student, as they are on one day. */
export type Student = Coming & {
  id: string;
  full_name: string;
  /** Null for another print, whose lines cannot be estimated. */
  lines_per_page: number | null;
  /** Null until the student has been set up. Nothing can be recorded before that. */
  current_juz: number | null;
  surah_order: SurahOrder;
  finished_juz: number[];
  /** Null until attendance is taken. */
  attendance: AttendanceStatus | null;
  alert: AbsenceAlert | null;
  /** Whether a parent reported an absence for this day, unless an admin has answered that it is not excused. */
  reported: boolean;
  /** What was recorded on this day. */
  recitations: Recitation[];
  /** What is set as next now, whichever day this is. */
  next: (NextPortion & { slot: number })[];
  /** The last time each juz was heard, up to this day. When that was on this very day, also the one before, because one of this day can be corrected. */
  heard: Heard[];
  /** The latest sabaq para before this day. */
  last_para: SabaqPara | null;
};

/** The arguments of the database function `save_recitation`, by their own names. */
export type SaveInput = {
  p_student_id: string;
  p_day: Day;
  p_kind: Kind;
  p_slot: number;
  p_portion: Omit<Portion, 'kind'> & { lines?: number | null };
  p_mistakes: number | null;
  p_result: Result;
  p_note: string | null;
  p_next: NextPortion | null;
};
