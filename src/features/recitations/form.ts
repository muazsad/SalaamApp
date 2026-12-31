// The record form as plain functions: what is filled in, what is missing, what will be saved, and
// what comes next. The components only draw this.

import { ayahCount, estimateLines, passage, type Ayah } from '@/features/quran/lines';
import { dayText, daysBetween, type Day } from '@/lib/dates';
import { newId } from '@/lib/newId';

import {
  ayahAfter,
  changesNext,
  lastPageToFill,
  nextDhor,
  nextJuzTest,
  nextSabaq,
  nextSabaqPara,
  type Dhor,
  type FinishedJuz,
  type JuzTest,
  type Sabaq,
  type SabaqPara,
} from './next';
import { recordOf, samePart } from './lesson';
import type { Part, Recitation, SaveInput, Student } from './types';
import { nextText, portionText, RESULT_WORDS, type NextPortion, type Result } from './wording';

export const ALL_QUARTERS = [1, 2, 3, 4];
export const MAX_LINES = 500; // the limits the database sets
export const MAX_PAGE = 2000;
export const MAX_MISTAKES = 999;
export const MAX_NOTE = 500;
export const TILES = 15;

/** Everything on the form. Null means not entered yet. */
export type Draft = {
  juz: number | null;
  start: Ayah | null;
  end: Ayah | null;
  ends_partway: boolean;
  lines: number | null;
  page_from: number | null;
  page_to: number | null;
  quarters: number[];
  result: Result | null;
  mistakes: number | null;
  note: string;
  /** What the teacher set as next. Null means the app's suggestion. */
  ownNext: NextPortion | null;
};

export type FormFor = { student: Student; part: Part; day: Day; today: Day };

const EMPTY: Draft = {
  juz: null,
  start: null,
  end: null,
  ends_partway: false,
  lines: null,
  page_from: null,
  page_to: null,
  quarters: [],
  result: null,
  mistakes: null,
  note: '',
  ownNext: null,
};

const setAsNext = ({ student, part }: FormFor): NextPortion | null => {
  const found = student.next.find((next) => samePart(next, part));
  if (!found) return null;
  const { slot: _slot, ...next } = found;
  return next;
};

/** The form as it opens: the saved record, or what was set as next. */
export function startDraft(form: FormFor): Draft {
  const record = recordOf(form.student, form.part);
  return record ? fromRecord(form, record) : fromNext(form, setAsNext(form));
}

function fromRecord(form: FormFor, record: Recitation): Draft {
  return {
    juz: record.juz ?? null,
    start: ayahOf(record.start_surah, record.start_ayah),
    end: ayahOf(record.end_surah, record.end_ayah),
    ends_partway: record.ends_partway ?? false,
    lines: record.lines,
    page_from: record.page_from ?? null,
    page_to: record.page_to ?? null,
    quarters: record.quarters ?? [],
    result: record.result,
    mistakes: record.mistakes,
    note: record.note ?? '',
    // Correcting only the note must not undo what the teacher set as next.
    ownNext: changesNext(form.day, form.today) ? setAsNext(form) : null,
  };
}

function fromNext({ student, part }: FormFor, next: NextPortion | null): Draft {
  switch (part.kind) {
    case 'sabaq': {
      const start = ayahOf(next?.start_surah, next?.start_ayah);
      const end = ayahOf(next?.end_surah, next?.end_ayah);
      return { ...EMPTY, start, end, lines: linesOf(student, start, end) };
    }
    case 'sabaq_para':
      return next === null
        ? { ...EMPTY, juz: student.current_juz }
        : { ...EMPTY, juz: next.juz ?? null, page_from: next.page_from ?? null, page_to: lastPageToFill(next, student.last_para) };
    case 'dhor':
    case 'juz_test':
      return { ...EMPTY, juz: next?.juz ?? null, quarters: next?.quarters ?? [] };
  }
}

const ayahOf = (surah: number | null | undefined, ayah: number | null | undefined): Ayah | null =>
  surah == null || ayah == null ? null : { surah, ayah };

const sameAyah = (a: Ayah, b: Ayah) => a.surah === b.surah && a.ayah === b.ayah;

function linesOf(student: Student, start: Ayah | null, end: Ayah | null): number | null {
  const lines = start && end && estimateLines(start, end, student.lines_per_page);
  return lines && Math.min(lines, MAX_LINES);
}

const MOVES_NEXT = ['juz', 'start', 'end', 'ends_partway', 'page_from', 'page_to', 'quarters', 'result'] as const;

/** A change to the form. A new portion or result needs a new suggestion for what is next. */
export function edit(draft: Draft, change: Partial<Draft>): Draft {
  const changed = { ...draft, ...change };
  const moved = MOVES_NEXT.some((key) => JSON.stringify(changed[key]) !== JSON.stringify(draft[key]));
  return moved && !('ownNext' in change) ? { ...changed, ownNext: null } : changed;
}

export const isChanged = (before: Draft, after: Draft) => JSON.stringify(before) !== JSON.stringify(after);

// Sabaq ----------------------------------------------------------------------

export const chooseEnd = (student: Student, draft: Draft, end: Ayah): Draft =>
  draft.end && sameAyah(draft.end, end) ? draft : edit(draft, { end, ends_partway: false, lines: linesOf(student, draft.start, end) });

/** The last ayah stays if it is still ahead in the same surah. Otherwise it is asked again. */
export function chooseStart(student: Student, draft: Draft, start: Ayah): Draft {
  if (draft.start && sameAyah(draft.start, start)) return draft;
  const end = draft.end && draft.end.surah === start.surah && draft.end.ayah >= start.ayah ? draft.end : null;
  return edit(draft, { start, end, ends_partway: end !== null && draft.ends_partway, lines: linesOf(student, start, end) });
}

export type AyahTile = Ayah & { lines: number | null; selected: boolean };

/** The ayahs to tap, 15 at a time and always as far as the one chosen, in one group per surah. */
export function ayahTiles(student: Student, { start, end }: Draft, asked: number): { groups: AyahTile[][]; more: boolean } {
  if (start === null) return { groups: [], more: false };
  const chosen = end === null ? 0 : passage(start, end).length;
  const count = Math.max(asked, Math.ceil(chosen / TILES) * TILES);
  const groups: AyahTile[][] = [];
  let at: Ayah | null = start;
  for (let n = 1; at !== null && n <= count; n++) {
    const tile = { ...at, lines: estimateLines(start, at, student.lines_per_page), selected: n <= chosen };
    const group = groups.at(-1);
    if (group && group[0].surah === at.surah) group.push(tile);
    else groups.push([tile]);
    at = ayahAfter(at, student.surah_order);
  }
  return { groups, more: at !== null };
}

// Sabaq para -----------------------------------------------------------------

/** The last page is never before the first, so it moves along with it. */
export const withFirstPage = ({ page_to }: { page_to: number | null }, page_from: number | null) => ({
  page_from,
  page_to: page_from !== null && page_to !== null ? Math.max(page_from, page_to) : page_to,
});

// Dhor and juz tests ---------------------------------------------------------

/** A juz to choose for dhor or a test, with the days since it was last heard. */
export type JuzChoice = FinishedJuz & { isCurrent: boolean };

/** Finished juz only. A test can also be on the current one. A record being corrected does not count. */
export function juzChoices({ student, part, day }: FormFor): JuzChoice[] {
  const correcting = recordOf(student, part)?.id;
  const choices = student.finished_juz.map((juz) => {
    const days = student.heard
      .filter((one) => one.juz === juz && one.recitation_id !== correcting)
      .map((one) => daysBetween(one.day, day));
    return { juz, daysSinceHeard: days.length > 0 ? Math.min(...days) : null, isCurrent: false };
  });
  if (part.kind === 'juz_test' && student.current_juz !== null && !student.finished_juz.includes(student.current_juz)) {
    choices.push({ juz: student.current_juz, daysSinceHeard: null, isCurrent: true });
  }
  return choices.sort((a, b) => a.juz - b.juz);
}

export function sinceText({ daysSinceHeard, isCurrent }: JuzChoice): string {
  if (isCurrent) return 'Current';
  if (daysSinceHeard === null) return 'Not heard';
  if (daysSinceHeard === 0) return 'Today';
  return daysSinceHeard === 1 ? '1 day' : `${daysSinceHeard} days`;
}

export const toggleQuarter = (quarters: readonly number[], quarter: number) =>
  ALL_QUARTERS.filter((one) => (one === quarter) !== quarters.includes(one));

// Saving ---------------------------------------------------------------------

type Recited = Sabaq | SabaqPara | Dhor | JuzTest;

/** What was recited, or null while something is missing. */
export function recited({ kind }: Part, draft: Draft): Recited | null {
  const { juz, start, end, ends_partway, page_from, page_to, quarters } = draft;
  switch (kind) {
    case 'sabaq':
      return start && end && { kind, start_surah: start.surah, start_ayah: start.ayah, end_surah: end.surah, end_ayah: end.ayah, ends_partway };
    case 'sabaq_para':
      return juz !== null && page_from !== null && page_to !== null && page_to >= page_from ? { kind, juz, page_from, page_to } : null;
    case 'dhor':
    case 'juz_test':
      return juz !== null && quarters.length > 0 ? { kind, juz, quarters } : null;
  }
}

/** What still has to be entered, worded for the Save button. Null when the form can be saved. */
export function missing({ kind }: Part, draft: Draft): string | null {
  if (recited({ kind, slot: 1 }, draft) === null) {
    if (kind === 'sabaq') return draft.start === null ? 'Choose the first ayah' : 'Tap the last ayah';
    if (kind === 'sabaq_para') return 'Enter the pages';
    return draft.juz === null ? 'Choose a juz' : 'Choose how much of it';
  }
  if (kind === 'sabaq' && draft.lines === null) return 'Enter the lines';
  return draft.result === null ? 'Choose a result' : null;
}

export type WhatNext =
  | { state: 'past' } // an earlier day never changes what is next
  | { state: 'later' } // there is no result to go by yet
  | { state: 'ask' } // the student reached the end, so only the teacher knows
  | { state: 'nothing' } // no test until one is booked
  | { state: 'set'; next: NextPortion };

export function whatNext(form: FormFor, draft: Draft): WhatNext {
  if (!changesNext(form.day, form.today)) return { state: 'past' };
  const portion = recited(form.part, draft);
  if (portion === null || draft.result === null) return { state: 'later' };
  const next = draft.ownNext ?? suggestNext(form, portion, draft.result);
  if (next !== null) return { state: 'set', next };
  return { state: portion.kind === 'sabaq' ? 'ask' : 'nothing' };
}

function suggestNext(form: FormFor, portion: Recited, result: Result): NextPortion | null {
  switch (portion.kind) {
    case 'sabaq':
      return nextSabaq(portion, result, form.student.surah_order);
    case 'sabaq_para':
      return nextSabaqPara(portion, result);
    case 'dhor': {
      const other = form.student.next.find(({ kind, slot }) => kind === 'dhor' && slot !== form.part.slot);
      return nextDhor(portion, result, juzChoices(form), other?.juz ?? null);
    }
    case 'juz_test':
      return nextJuzTest(portion, result);
  }
}

export function whatNextText(what: WhatNext): string {
  switch (what.state) {
    case 'past':
      return 'Not changed by an earlier day';
    case 'later':
      return 'Choose a result to see it';
    case 'ask':
      return 'Nothing left. Choose where to go next';
    case 'nothing':
      return 'No test booked';
    case 'set': {
      const { kind, due_on } = what.next;
      const when = kind !== 'juz_test' ? '' : due_on ? `, ${dayText(due_on)}` : ', no date yet';
      return nextText(what.next) + when;
    }
  }
}

/** After a Fail the same juz is tested again, and the teacher picks the date. */
export const asksForDate = (what: WhatNext) =>
  what.state === 'set' && what.next.kind === 'juz_test' && what.next.is_repeat === true && !what.next.due_on;

/** What is sent to `save_recitation`, or null while something is missing. */
export function saveInput(form: FormFor, draft: Draft): SaveInput | null {
  const portion = recited(form.part, draft);
  const next = whatNext(form, draft);
  if (portion === null || draft.result === null || missing(form.part, draft) !== null || next.state === 'ask') return null;
  const { kind, ...columns } = portion;
  return {
    p_student_id: form.student.id,
    p_day: form.day,
    p_kind: kind,
    p_slot: form.part.slot,
    p_portion: kind === 'sabaq' ? { ...columns, lines: draft.lines } : columns,
    p_mistakes: draft.mistakes,
    p_result: draft.result,
    p_note: draft.note.trim() || null,
    p_next: next.state === 'set' ? next.next : null,
  };
}

/** One press of Save. */
export type Press = { input: SaveInput; saveId: string };

/** Retry sends the same save again, under the same number. Anything else that was entered is a new one. */
export const pressOf = (input: SaveInput, last: Press | null): Press =>
  last !== null && JSON.stringify(last.input) === JSON.stringify(input) ? last : { input, saveId: newId() };

// After a juz test -----------------------------------------------------------

/** Passing a test on the current juz may mean that it is finished. The teacher decides. */
export const mayBeFinished = ({ student, part }: FormFor, draft: Draft) =>
  part.kind === 'juz_test' &&
  (draft.result === 'good' || draft.result === 'mistakes') &&
  student.current_juz !== null &&
  draft.juz === student.current_juz &&
  !student.finished_juz.includes(student.current_juz);

/** Juz the student could start after this one, with the likeliest: the next in their own order. */
export function juzToStart({ current_juz, finished_juz, surah_order }: Student): { juz: number[]; likeliest: number | null } {
  const left = Array.from({ length: 30 }, (_, n) => n + 1).filter((juz) => juz !== current_juz && !finished_juz.includes(juz));
  const inOrder = surah_order === 'backward' ? [...left].reverse() : left;
  const ahead = inOrder.find((juz) => current_juz !== null && (surah_order === 'backward' ? juz < current_juz : juz > current_juz));
  return { juz: left, likeliest: ahead ?? inOrder[0] ?? null };
}

/** Every ayah of a surah, for the picker. */
export const ayahsOf = (surah: number) => Array.from({ length: ayahCount(surah) }, (_, n) => n + 1);

/** The line under a student when a test is chosen: the result that day, or the booking. */
export function testText({ recitations, next }: Student): string | undefined {
  const taken = recitations.find(({ kind }) => kind === 'juz_test');
  if (taken) return `${portionText(taken)}: ${RESULT_WORDS[taken.result].teachers}`;
  const booked = next.find(({ kind }) => kind === 'juz_test');
  return booked && `Booked: Juz ${booked.juz}, ${booked.due_on ? dayText(booked.due_on) : 'no date yet'}`;
}
