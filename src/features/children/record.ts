// The words of a child's daily record, from sections 3 to 5 of docs/SPEC.md.

import type { AttendanceStatus } from '@/features/attendance/status';
import { nextText, portionText, RESULT_WORDS, type Kind, type Result } from '@/features/recitations/wording';
import type { Day } from '@/lib/dates';

import { fullDate } from './days';
import type { Lesson, Next } from './types';

const NAMES: Record<Kind, string> = { sabaq: 'Sabaq', sabaq_para: 'Sabaq para', dhor: 'Dhor', juz_test: 'Juz test' };
const ORDER: Kind[] = ['sabaq', 'sabaq_para', 'dhor', 'juz_test'];

type Part = { kind: Kind; slot: number };

export const inOrder = (a: Part, b: Part) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || a.slot - b.slot;

/** "Dhor", or "Dhor 1" and "Dhor 2" when there are two. */
export const nameOf = ({ kind, slot }: Part, all: readonly Part[]) =>
  NAMES[kind] + (kind === 'dhor' && all.some((other) => other.slot > 1) ? ` ${slot}` : '');

export type RecordLine = { id: string; name: string; portion: string; result: Result; word: string };

/** What was recited, in the order of a lesson, with the parents' word for each result. */
export const recordLines = (lessons: readonly Lesson[]): RecordLine[] =>
  [...lessons].sort(inOrder).map((lesson) => ({
    id: lesson.id,
    name: nameOf(lesson, lessons),
    portion: portionText(lesson),
    result: lesson.result,
    word: RESULT_WORDS[lesson.result].parents,
  }));

export type TeacherNotes = { teacher: string; notes: { id: string; about: string; text: string }[] };

/** The notes under the display name of the teacher who wrote them. */
export function teacherNotes(lessons: readonly Lesson[]): TeacherNotes[] {
  const byTeacher = new Map<string, TeacherNotes>();
  for (const lesson of [...lessons].sort(inOrder)) {
    if (lesson.note === null) continue;
    const teacher = lesson.teacher ?? 'Teacher'; // the login has been deleted
    const group = byTeacher.get(teacher) ?? { teacher, notes: [] };
    group.notes.push({ id: lesson.id, about: nameOf(lesson, lessons), text: lesson.note });
    byTeacher.set(teacher, group);
  }
  return [...byTeacher.values()];
}

export type NextLine = { name: string; portion: string };

export const bookedText = (test: Next, today: Day) =>
  nextText(test) + (test.due_on ? `, on ${fullDate(test.due_on, today)}` : '');

export const nextLines = (next: readonly Next[], today: Day): NextLine[] =>
  [...next].sort(inOrder).map((one) => ({
    name: nameOf(one, next),
    portion: one.kind === 'juz_test' ? bookedText(one, today) : nextText(one),
  }));

export const ATTENDANCE_WORDS: Record<AttendanceStatus, string> = {
  present: 'Present',
  late: 'Late',
  absent: 'Absent',
  excused: 'Absent, excused',
};
