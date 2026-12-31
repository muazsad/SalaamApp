import { ayahCount } from '@/features/quran/lines';

import { startDraft } from '../form';
import { partsOf } from '../lesson';
import type { SaveInput } from '../types';
import type { NextPortion } from '../wording';
import { CLASS, LARGE_CLASS } from './school';
import { openSchool } from './server';

const now = () => new Date('2026-12-30T15:00:00Z'); // a Wednesday
const TODAY = '2026-12-30';
const open = () => openSchool({ now });
const named = (school: ReturnType<typeof open>, name: string, day = TODAY) =>
  school.classDay('class-1', day).find(({ full_name }) => full_name.startsWith(name))!;

const dhor = (student: string, change: Partial<SaveInput> = {}): SaveInput => ({
  p_student_id: student,
  p_day: TODAY,
  p_kind: 'dhor',
  p_slot: 1,
  p_portion: { juz: 1, quarters: [1, 2] },
  p_mistakes: 2,
  p_result: 'good',
  p_note: null,
  p_next: { kind: 'dhor', juz: 1, quarters: [3, 4] },
  ...change,
});

test('about 15 students in order of name, with nothing recorded today', () => {
  const students = open().classDay('class-1', TODAY);
  expect(students).toHaveLength(15);
  expect(students.map(({ full_name }) => full_name)).toEqual(CLASS.map(({ name }) => name).sort());
  expect(students.every(({ recitations }) => recitations.length === 0)).toBe(true);
});

test('the made-up starting points exist in the Quran', () => {
  for (const { sabaq } of CLASS) if (sabaq) expect(sabaq.from[1]).toBeLessThanOrEqual(ayahCount(sabaq.from[0]));
});

test('everyone but the new student can be recorded without setting anything up', () => {
  for (const student of open().classDay('class-1', TODAY)) {
    if (student.full_name === 'Dawud Malik') continue;
    for (const part of partsOf(student)) {
      const draft = startDraft({ student, part, day: TODAY, today: TODAY });
      expect(part.kind === 'sabaq' ? draft.start : draft.juz).not.toBeNull();
      if (part.kind === 'sabaq_para') expect(draft.page_to).not.toBeNull();
    }
  }
});

test('saving again replaces the first save, and an empty next keeps the old one', () => {
  const school = open();
  const { id } = named(school, 'Aisha');
  school.save(dhor(id));
  const again = school.save(dhor(id, { p_result: 'fail', p_mistakes: null, p_next: null }));
  expect(again.recitations).toHaveLength(1);
  expect(again.recitations[0]).toMatchObject({ result: 'fail', mistakes: null });
  expect(again.next.find(({ kind }) => kind === 'dhor')).toMatchObject({ juz: 1, quarters: [3, 4] });
});

test('taking a juz test clears its booking, and a Fail books it again', () => {
  const school = open();
  const { id } = named(school, 'Khadija');
  const test: Partial<SaveInput> = { p_kind: 'juz_test', p_portion: { juz: 5, quarters: [1, 2, 3, 4] } };
  const booked = (student: ReturnType<typeof school.save>) => student.next.filter(({ kind }) => kind === 'juz_test');
  expect(booked(school.save(dhor(id, { ...test, p_next: null })))).toEqual([]);
  const next: NextPortion = { kind: 'juz_test', juz: 5, quarters: [1, 2, 3, 4], is_repeat: true, due_on: null };
  expect(booked(school.save(dhor(id, { ...test, p_result: 'fail', p_next: next })))).toHaveLength(1);
});

test('a juz test saved for an earlier day leaves an upcoming booking alone', () => {
  const school = open();
  const { id } = named(school, 'Khadija');
  const test: Partial<SaveInput> = { p_day: '2026-12-28', p_kind: 'juz_test', p_portion: { juz: 4, quarters: [1, 2, 3, 4] }, p_next: null };
  expect(school.save(dhor(id, test)).next.find(({ kind }) => kind === 'juz_test')).toMatchObject({ juz: 5 });
});

test.each([
  ['a future date', { p_day: '2026-12-31' }],
  ['a dhor without quarters', { p_portion: { juz: 1, quarters: [] } }],
  ['a fifth quarter', { p_portion: { juz: 1, quarters: [5] } }],
  ['a last page before the first', { p_kind: 'sabaq_para', p_portion: { juz: 1, page_from: 9, page_to: 8 } }],
  ['a sabaq without lines', { p_kind: 'sabaq', p_portion: { start_surah: 1, start_ayah: 1, end_surah: 1, end_ayah: 2 } }],
] as const)('refuses %s', (_what, change) => {
  const school = open();
  expect(() => school.save(dhor(named(school, 'Aisha').id, change as Partial<SaveInput>))).toThrow();
});

test('deleting puts the portion back, and an earlier day leaves what is next alone', () => {
  const school = open();
  const { id } = named(school, 'Aisha');
  school.save(dhor(id));
  const back = school.remove(id, TODAY, { kind: 'dhor', slot: 1 }, { kind: 'dhor', juz: 1, quarters: [1, 2] });
  expect(back.recitations).toEqual([]);
  expect(back.next.find(({ kind }) => kind === 'dhor')).toMatchObject({ quarters: [1, 2] });
  const past = school.remove(id, '2026-12-29', { kind: 'dhor', slot: 1 }, null);
  expect(past.next).toEqual(back.next);
});

test('a class of 50 for checking a long list', () => {
  const school = openSchool({ now, large: true });
  expect(school.staffHome().classes).toHaveLength(2);
  expect(school.classDay('class-2', TODAY)).toHaveLength(50);
  expect(new Set(LARGE_CLASS.map(({ name }) => name)).size).toBe(50);
});
