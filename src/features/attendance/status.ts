// The rules of attendance, from sections 1 (A2), 4 and 17 of docs/SPEC.md.

import type { Tried } from '@/lib/changes';
import type { Day } from '@/lib/dates';
import { clockText } from '@/lib/times';

export type AttendanceStatus = 'present' | 'late' | 'absent' | 'excused';

const ORDER: AttendanceStatus[] = ['present', 'late', 'absent', 'excused'];

/** What teachers see. Parents have their own words, in features/children/record.ts. */
export const STATUS_WORDS: Record<AttendanceStatus, string> = { present: 'Present', late: 'Late', absent: 'Absent', excused: 'Excused' };

/** Whether a student is expected by now, or later today, or does not come on this day of the week. */
export type Coming = { comes: 'now' | 'later' | 'not_today'; starts_at: string };

/** What a parent said about this day, unless an admin has answered that it is not excused. */
export type Reported = { status: 'waiting' | 'excused'; reason: string };

/** What is marked about one student. The time, such as "08:25:00", is there only for Late, and only when it is known. */
export type Mark = { status: AttendanceStatus; arrived_at: string | null };

/** The same about a day of one student. */
export type Attended = Mark & { day: Day };

/** One student on the attendance list. The status is null until it is saved for that day. */
export type RollRow = Coming & { id: string; full_name: string; status: AttendanceStatus | null; arrived_at: string | null; reported: Reported | null };

/** What the teacher tapped, by student. Null is for one who was tapped until nothing is marked again. */
export type Marks = Readonly<Record<string, Mark | null>>;

const PRESENT: Mark = { status: 'present', arrived_at: null };

/** Nobody knows yet about a student who is not expected, so nothing is assumed. */
const startsEmpty = ({ status, comes }: RollRow) => status === null && comes !== 'now';
function before(row: RollRow): Mark | null {
  if (row.status !== null) return { status: row.status, arrived_at: row.arrived_at };
  if (startsEmpty(row)) return null;
  if (row.reported !== null) return { status: row.reported.status === 'excused' ? 'excused' : 'absent', arrived_at: null };
  return PRESENT;
}

/** Everyone who is expected starts as Present, except for those whose parents reported an absence. */
export const shownMark = (row: RollRow, marks: Marks): Mark | null => marks[row.id] ?? before(row);

/**
 * What a tap on a student changes it to. After the last status it starts again. A mark that a failed try sent may
 * be saved, and cannot be taken back to nothing any more. A student who is late has just arrived, so the time is
 * that of the school's clock: null on an earlier day, when nobody knows it.
 */
export function markAfter(row: RollRow, marks: Marks, clock: string | null, tried: Tried<Marks> = []): Mark | null {
  const shown = shownMark(row, marks);
  const first = startsEmpty(row) && !tried.some((sent) => row.id in sent) ? null : ORDER[0];
  const status = shown === null ? ORDER[0] : (ORDER[ORDER.indexOf(shown.status) + 1] ?? first);
  if (status === null) return null;
  if (status === row.status) return before(row); // all the way round, back to what is saved
  return { status, arrived_at: status === 'late' ? clock : null };
}

const isSame = (a: Mark | null, b: Mark | null) => a?.status === b?.status && a?.arrived_at === b?.arrived_at;

/** Whether a try sent something else about this student, which may be what is saved now. */
const mayBeElse = (tried: Tried<Marks>, id: string, mark: Mark | null) => tried.some((sent) => id in sent && !isSame(sent[id] ?? null, mark));

/** "Arrived at 8:25 am" */
export const arrivalText = (arrived_at: string): string => `Arrived at ${clockText(arrived_at)}`;

/** "Late, arrived at 8:25 am" */
export const withArrival = (word: string, arrived_at: string | null): string =>
  arrived_at === null ? word : `${word}, arrived at ${clockText(arrived_at)}`;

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
    ? `Everyone${roll.some(({ reported }) => reported !== null) ? ' else' : ''} starts as present. Tap a student once for late, twice for absent, three times for excused.`
    : 'Tap a student to change what is saved.';

/** Whether something would be lost by leaving. A list nobody tapped can simply be opened again. */
export const isMarked = (roll: readonly RollRow[], marks: Marks, tried: Tried<Marks> = []): boolean =>
  roll.some((row) => !isSame(shownMark(row, marks), before(row)) || mayBeElse(tried, row.id, shownMark(row, marks)));

export type AttendanceToSave = {
  /** Still as they started. Saved only where nothing is recorded yet. */
  assumedPresent: string[];
  /** The same for students whose parents reported an absence. */
  assumedAway: { id: string; status: 'absent' | 'excused' }[];
  /** What the teacher decided. */
  marked: { id: string; status: AttendanceStatus; arrived_at?: string | null }[];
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
  const toSave: AttendanceToSave = { assumedPresent: [], assumedAway: [], marked: [] };
  for (const row of roll) {
    const mark = shownMark(row, marks);
    if (mark === null) continue;
    const { id } = row;
    const { status } = mark;
    const isUntouched = isSame(mark, before(row)) && !mayBeElse(tried, id, mark);
    if (!isUntouched) toSave.marked.push({ id, status, ...(status === 'late' && { arrived_at: mark.arrived_at }) });
    else if (row.status !== null) continue; // saved already
    else if (status === 'absent' || status === 'excused') toSave.assumedAway.push({ id, status });
    else toSave.assumedPresent.push(id);
  }
  return toSave;
}

/** What a try marked, for `tried`. */
export const marksIn = ({ marked }: AttendanceToSave): Marks => Object.fromEntries(marked.map(({ id, status, arrived_at = null }) => [id, { status, arrived_at }]));

const isHere = (status: AttendanceStatus) => status === 'present' || status === 'late';

/** "9 of 10 here". Whoever is not marked and not expected is left out. */
export function hereText(statuses: readonly (AttendanceStatus | null)[]): string {
  const known = statuses.filter((status) => status !== null);
  return `${known.filter(isHere).length} of ${known.length} here`;
}
