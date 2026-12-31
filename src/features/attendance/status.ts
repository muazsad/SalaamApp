// The rules of attendance, from sections 1 (A2) and 4 of docs/SPEC.md.

export type AttendanceStatus = 'present' | 'late' | 'absent' | 'excused';

const ORDER: AttendanceStatus[] = ['present', 'late', 'absent', 'excused'];

/** What teachers see. Parents have their own words, in features/children/record.ts. */
export const STATUS_WORDS: Record<AttendanceStatus, string> = { present: 'Present', late: 'Late', absent: 'Absent', excused: 'Excused' };

/** What a tap on a student changes the status to. After the last it starts again. */
export const statusAfter = (status: AttendanceStatus): AttendanceStatus => ORDER[(ORDER.indexOf(status) + 1) % ORDER.length];

/** One student on the attendance list. The status is null until it is saved for that day. */
export type RollRow = { id: string; full_name: string; status: AttendanceStatus | null };

/** What the teacher tapped, by student. */
export type Marks = Readonly<Record<string, AttendanceStatus>>;

/** Everyone starts as Present. */
export const shownStatus = ({ id, status }: RollRow, marks: Marks): AttendanceStatus => marks[id] ?? status ?? 'present';

/** The line above the list. Once something is saved, not everyone starts as Present any more. */
export const howToMark = (roll: readonly RollRow[]): string =>
  roll.every(({ status }) => status === null)
    ? 'Everyone starts as present. Tap a student once for late, twice for absent, three times for excused.'
    : 'Tap a student to change what is saved.';

/** Whether something would be lost by leaving. A list nobody tapped can simply be opened again. */
export const isMarked = (roll: readonly RollRow[], marks: Marks): boolean =>
  roll.some((row) => shownStatus(row, marks) !== (row.status ?? 'present'));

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
 */
export function attendanceToSave(roll: readonly RollRow[], marks: Marks): AttendanceToSave {
  const toSave: AttendanceToSave = { assumedPresent: [], marked: [] };
  for (const row of roll) {
    const status = shownStatus(row, marks);
    if (row.status === null && status === 'present') toSave.assumedPresent.push(row.id);
    else if (status !== row.status) toSave.marked.push({ id: row.id, status });
  }
  return toSave;
}

const isHere = (status: AttendanceStatus) => status === 'present' || status === 'late';

/** "9 of 10 here" */
export const hereText = (statuses: readonly AttendanceStatus[]) => `${statuses.filter(isHere).length} of ${statuses.length} here`;

/** How far attendance is for a class today, and whether somebody still has to take it. */
export function attendanceState(statuses: readonly (AttendanceStatus | null)[]): { taken: boolean; text: string } {
  const marked = statuses.filter((status) => status !== null);
  if (marked.length === 0) return { taken: false, text: 'attendance not taken yet' };
  if (marked.length < statuses.length) return { taken: false, text: `attendance taken for ${marked.length} of ${statuses.length}` };
  return { taken: true, text: hereText(marked) };
}
