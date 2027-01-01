// What a parent reported about an absence, and what an admin decided. Section 18 of docs/SPEC.md.

import type { Day } from '@/lib/dates';

export type ReportStatus = 'waiting' | 'excused' | 'not_excused';

/** What a parent enters. One day has the same day twice. */
export type ReportRow = { first_day: Day; last_day: Day; reason: string };

/** As a parent of the child sees it. */
export type Report = ReportRow & { id: string; status: ReportStatus };

/** As an admin sees it. */
export type SchoolReport = Report & {
  student_id: string;
  /** Null when that login no longer exists. */
  reported_by: string | null;
};
