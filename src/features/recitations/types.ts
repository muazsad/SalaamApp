// What the screens are given. The names are the database's own column names, so that real rows can
// take the place of the made-up ones without touching a screen.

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

export type AttendanceStatus = 'present' | 'late' | 'absent' | 'excused';

/** How telling the parents about an absence went. */
export type AbsenceAlert = { state: 'waiting'; at: string } | { state: 'told' | 'not_reached' | 'nobody' };

/** One student, as they are on one day. */
export type Student = {
  id: string;
  full_name: string;
  /** Null for another print, whose lines cannot be estimated. */
  lines_per_page: number | null;
  current_juz: number;
  surah_order: SurahOrder;
  finished_juz: number[];
  /** Null until attendance is taken. */
  attendance: AttendanceStatus | null;
  alert: AbsenceAlert | null;
  /** What was recorded on this day. */
  recitations: Recitation[];
  /** What is set as next now, whichever day this is. */
  next: (NextPortion & { slot: number })[];
  /** The last two times each juz was heard, up to this day: two, so that one can be corrected. */
  heard: { recitation_id: string; juz: number; day: Day }[];
  /** The latest sabaq para before this day. */
  last_para: SabaqPara | null;
};

export type SchoolClass = { id: string; name: string };
export type StaffHome = { time_zone: string; school_days: number[]; classes: SchoolClass[] };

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
