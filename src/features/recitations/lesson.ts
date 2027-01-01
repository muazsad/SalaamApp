// The parts of a student's lesson, the order of the class list, and where Save goes next.

import { byComing } from '@/features/attendance/status';

import { hasSecondDhor } from './next';
import type { AbsenceAlert, Part, Recitation, Student } from './types';
import { RESULT_WORDS } from './wording';

export const samePart = (a: Part, b: Part) => a.kind === b.kind && a.slot === b.slot;

export const recordOf = (student: Student, part: Part): Recitation | null =>
  student.recitations.find((recitation) => samePart(recitation, part)) ?? null;

/**
 * The parts of a daily lesson, in order. No dhor without a finished juz, and a second dhor only when
 * one is set as next or was recorded. Juz tests are not part of the daily lesson.
 */
export function partsOf(student: Student): Part[] {
  const recorded = (slot: number) => recordOf(student, { kind: 'dhor', slot }) !== null;
  const parts: Part[] = [
    { kind: 'sabaq', slot: 1 },
    { kind: 'sabaq_para', slot: 1 },
  ];
  const second = hasSecondDhor(student.next) || recorded(2);
  if (student.finished_juz.length > 0 || second || recorded(1)) parts.push({ kind: 'dhor', slot: 1 });
  if (second) parts.push({ kind: 'dhor', slot: 2 });
  return parts;
}

export const partsLeft = (student: Student): Part[] =>
  partsOf(student).filter((part) => recordOf(student, part) === null);

/** An absent or excused student's lesson cannot be recorded until attendance is corrected. */
export const isAway = ({ attendance }: Pick<Student, 'attendance'>) => attendance === 'absent' || attendance === 'excused';

/** A new student has no set-up yet, so there is nothing to go by. The student page asks for it. */
export const isNew = ({ current_juz }: Pick<Student, 'current_juz'>) => current_juz === null;

/** Whether a tap on the row opens the record form. */
export const canRecord = (student: Student) => !isAway(student) && !isNew(student);

const hasAttendance = ({ attendance }: Student) => attendance !== null;

/** A parent has said that they are not coming, and nobody has taken attendance yet. */
const isReported = (student: Student) => student.reported && !hasAttendance(student);

/**
 * Students who still need something, then the new and the finished ones, those who are not here, those who are
 * reported absent, and those who are not expected.
 */
export function classList(students: readonly Student[]) {
  const reported = students.filter(isReported);
  const { expected, others } = byComing(students.filter((student) => !isReported(student)), hasAttendance);
  const ready = expected.filter(canRecord);
  return {
    toDo: ready.filter((student) => partsLeft(student).length > 0),
    notSetUp: expected.filter((student) => !isAway(student) && isNew(student)),
    finished: ready.filter((student) => partsLeft(student).length === 0),
    away: expected.filter(isAway),
    others: [{ title: 'Reported absent', rows: reported }, ...others].filter(({ rows }) => rows.length > 0),
  };
}

/** "13 of 15 here", or null until attendance is taken for everyone who is expected. */
export function hereText(students: readonly Student[]): string | null {
  const { expected } = byComing(students, hasAttendance);
  if (expected.length === 0 || !expected.every(hasAttendance)) return null;
  return `${expected.filter((student) => !isAway(student)).length} of ${expected.length} here`;
}

export const SEARCH_FROM = 16; // a search box appears when the class has more than 15 students

export const matches = (name: string, search: string) =>
  search.trim().toLowerCase().split(/\s+/).every((word) => name.toLowerCase().includes(word));

/** The part a tap on the row opens: the first not yet recorded, or the first when all are done. */
export const partToOpen = (student: Student): Part => partsLeft(student)[0] ?? partsOf(student)[0];

/**
 * Where Save goes: the student's next part that is not recorded, then the next student down the class
 * who still needs a lesson, starting again from the top. Null when nobody else does. A part before
 * the one just saved was skipped on purpose, so it does not come back by itself.
 */
export function afterSave(
  students: readonly Student[],
  studentId: string,
  parts: readonly Part[],
  saved: Part,
): { studentId: string; part: Part } | null {
  const at = students.findIndex(({ id }) => id === studentId);
  const later = parts.slice(parts.findIndex((part) => samePart(part, saved)) + 1);
  const part = later.find((one) => recordOf(students[at], one) === null);
  if (part) return { studentId, part };

  const others = [...students.slice(at + 1), ...students.slice(0, at)];
  const next = others.find((student) => canRecord(student) && !isReported(student) && (student.comes === 'now' || hasAttendance(student)) && partsLeft(student).length > 0);
  return next ? { studentId: next.id, part: partToOpen(next) } : null;
}

const NAMES = { sabaq: 'Sabaq', sabaq_para: 'Para', dhor: 'Dhor', juz_test: 'Juz test' };

/** "Dhor", or "Dhor 1" and "Dhor 2" for a student with two. */
export function partName(part: Part, parts: readonly Part[]): string {
  const two = part.kind === 'dhor' && parts.some(({ slot }) => slot === 2);
  return NAMES[part.kind] + (two ? ` ${part.slot}` : '');
}

/** What the row of an absent or excused student says. */
export function awayText({ attendance, alert }: Pick<Student, 'attendance' | 'alert'>): string {
  if (attendance === 'excused') return 'Excused';
  return alert === null ? 'Absent' : `Absent. ${alertText(alert)}`;
}

function alertText(alert: AbsenceAlert): string {
  switch (alert.state) {
    case 'waiting':
      return `Parents will be told at ${alert.at}`;
    case 'told':
      return 'Parents told';
    case 'reported':
      return 'Reported by a parent';
    case 'not_reached':
      return 'Not reached, please call';
    case 'nobody':
      return 'No parent to alert';
  }
}

/** What a screen reader says for a student's row, with every mark in words. */
export function rowLabel(student: Student): string {
  const parts = partsOf(student);
  const marks = parts.map((part) => {
    const record = recordOf(student, part);
    return `${partName(part, parts).toLowerCase()}, ${record ? RESULT_WORDS[record.result].teachers.toLowerCase() : 'not recorded'}`;
  });
  if (parts.every(({ kind }) => kind !== 'dhor')) marks.push('dhor, no finished juz yet');
  return [student.full_name, ...marks].join(', ');
}
