// The rules of attendance, from sections 1 (A2), 4 and 17 of docs/SPEC.md.

import { mayBeElse, type Tried } from '@/lib/changes';
import { clockText } from '@/lib/times';

export type AttendanceStatus = 'present' | 'late' | 'absent' | 'excused';

const ORDER: AttendanceStatus[] = ['present', 'late', 'absent', 'excused'];

/** What teachers see. Parents have their own words, in features/children/record.ts. */
export const STATUS_WORDS: Record<AttendanceStatus, string> = { present: 'Present', late: 'Late', absent: 'Absent', excused: 'Excused' };

/** Whether a student is expected by now, or later today, or does not come on this day of the week. */
export type Coming = { comes: 'now' | 'later' | 'not_today'; starts_at: string };

/** One student on the attendance list. The status is null until it is saved for that day. */
export type RollRow = Coming & { id: string; full_name: string; status: AttendanceStatus | null };

/** What the teacher tapped, by student. Null is for one who was tapped until nothing is marked again. */
export type Marks = Readonly<Record<string, AttendanceStatus | null>>;

/** Nobody knows yet about a student who is not expected, so nothing is assumed. */
const startsEmpty = ({ status, comes }: RollRow) => status === null && comes !== 'now';
const before = (row: RollRow) => row.status ?? (startsEmpty(row) ? null : 'present');

/** Everyone who is expected starts as Present. */
export const shownStatus = (row: RollRow, marks: Marks): AttendanceStatus | null => marks[row.id] ?? before(row);

/**
 * What a tap on a student changes the status to. After the last it starts again. A mark that a failed try sent may
 * be saved, and cannot be taken back to nothing any more.
 */
export function statusAfter(row: RollRow, marks: Marks, tried: Tried<Marks> = []): AttendanceStatus | null {
  const status = shownStatus(row, marks);
  if (status === null) return ORDER[0];
  return ORDER[ORDER.indexOf(status) + 1] ?? (startsEmpty(row) && !tried.some((sent) => row.id in sent) ? null : ORDER[0]);
}

/**
 * The students who are expected or marked, and the others: first those who come later today, by the time they
 * start, then those who do not come on this day.
 */
export function byComing<Row extends Coming>(rows: readonly Row[], isMarked: (row: Row) => boolean) {
  const others = rows.filter((row) => row.comes !== 'now' && !isMarked(row));
  const later = others.filter(({ comes }) => comes === 'later');
  const starts = [...new Set(later.map(({ starts_at }) => starts_at))].sort();
  return {
    expected: rows.filter((row) => !others.includes(row)),
    others: [
      ...starts.map((time) => ({ title: `Coming at ${clockText(time)}`, rows: later.filter(({ starts_at }) => starts_at === time) })),
      { title: 'No class on this day', rows: others.filter(({ comes }) => comes === 'not_today') },
    ].filter(({ rows: some }) => some.length > 0),
  };
}

/** The line above the list. Once something is saved, not everyone starts as Present any more. */
export const howToMark = (roll: readonly RollRow[]): string =>
  roll.every(({ status }) => status === null)
    ? 'Everyone starts as present. Tap a student once for late, twice for absent, three times for excused.'
    : 'Tap a student to change what is saved.';

/** Whether something would be lost by leaving. A list nobody tapped can simply be opened again. */
export const isMarked = (roll: readonly RollRow[], marks: Marks, tried: Tried<Marks> = []): boolean =>
  roll.some((row) => shownStatus(row, marks) !== before(row) || mayBeElse(tried, row.id, shownStatus(row, marks)));

export type AttendanceToSave = {
  /** Still as they started. Saved only where nothing is recorded yet. */
  assumedPresent: string[];
  /** What the teacher decided. */
  marked: { id: string; status: AttendanceStatus }[];
};

/**
 * What Save sends. A student the teacher did not touch is kept apart, and one who already has the
 * same status is left out. Somebody else may have marked that student absent since the list was
 * loaded, and an untouched "Present" must never undo that: parents would be told it was a mistake.
 *
 * `tried` is what earlier tries marked without an answer. An absence that was sent and then taken back is sent as
 * Present, because it may have arrived.
 */
export function attendanceToSave(roll: readonly RollRow[], marks: Marks, tried: Tried<Marks> = []): AttendanceToSave {
  const toSave: AttendanceToSave = { assumedPresent: [], marked: [] };
  for (const row of roll) {
    const status = shownStatus(row, marks);
    if (status === null) continue;
    if (mayBeElse(tried, row.id, status)) toSave.marked.push({ id: row.id, status });
    else if (row.status === null && status === 'present' && !startsEmpty(row)) toSave.assumedPresent.push(row.id);
    else if (status !== row.status) toSave.marked.push({ id: row.id, status });
  }
  return toSave;
}

/** What a try marked, for `tried`. */
export const marksIn = ({ marked }: AttendanceToSave): Marks => Object.fromEntries(marked.map(({ id, status }) => [id, status]));

const isHere = (status: AttendanceStatus) => status === 'present' || status === 'late';

/** "9 of 10 here". Whoever is not marked and not expected is left out. */
export function hereText(statuses: readonly (AttendanceStatus | null)[]): string {
  const known = statuses.filter((status) => status !== null);
  return `${known.filter(isHere).length} of ${known.length} here`;
}
