// What an admin is told about a student who is falling behind. The names are the database's own.

import type { Kind } from '@/features/recitations/wording';
import type { Day } from '@/lib/dates';

export type Warning = {
  student_id: string;
  /** Null when there is none at all. */
  last_sabaq: Day | null;
  /** For how many school days there was no new sabaq. Null when that is fine. */
  no_sabaq: number | null;
  /** The finished juz that were not heard for too long. */
  unheard: number[];
  /** What was Fail every time lately. */
  fails: Kind[];
};
