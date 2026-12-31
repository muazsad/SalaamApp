import { nextLines, recordLines, teacherNotes } from './record';
import type { Lesson } from './types';

const base = { day: '2027-01-06', slot: 1, result: 'good', note: null, teacher: 'Ustadh Kareem' } as const;
const SABAQ: Lesson = { ...base, id: 'sabaq', kind: 'sabaq', start_surah: 4, start_ayah: 75, end_surah: 4, end_ayah: 76 };
const PARA: Lesson = { ...base, id: 'para', kind: 'sabaq_para', juz: 5, page_from: 82, page_to: 89, result: 'mistakes' };
const DHOR: Lesson = { ...base, id: 'dhor-1', kind: 'dhor', juz: 2, quarters: [1, 2], result: 'fail' };
const DHOR_2: Lesson = { ...base, id: 'dhor-2', kind: 'dhor', slot: 2, juz: 3, quarters: [1, 2, 3, 4] };

// The example in section 5 of the spec.
test('what was recited, in the order of a lesson and in the words for parents', () => {
  const lines = recordLines([DHOR_2, PARA, DHOR, SABAQ]).map(({ name, portion, word }) => `${name}: ${portion}. ${word}`);
  expect(lines).toEqual([
    'Sabaq: An-Nisa 75 to 76. Good',
    'Sabaq para: Juz 5, pages 82 to 89. Passed with mistakes',
    'Dhor 1: First half of Juz 2. To repeat',
    'Dhor 2: Juz 3. Good',
  ]);
});

test('a single dhor has no number', () => {
  expect(recordLines([DHOR])[0].name).toBe('Dhor');
});

test('notes stand under the display name of whoever wrote them', () => {
  const notes = teacherNotes([
    { ...DHOR, note: 'Please listen at home.' },
    { ...PARA, note: 'Better.', teacher: 'Ustadha Maryam' },
    { ...SABAQ, note: 'Fluent.' },
    DHOR_2,
  ]);
  expect(notes).toEqual([
    { teacher: 'Ustadh Kareem', notes: [{ id: 'sabaq', about: 'Sabaq', text: 'Fluent.' }, { id: 'dhor-1', about: 'Dhor 1', text: 'Please listen at home.' }] },
    { teacher: 'Ustadha Maryam', notes: [{ id: 'para', about: 'Sabaq para', text: 'Better.' }] },
  ]);
  expect(teacherNotes([{ ...SABAQ, note: 'Fluent.', teacher: null }])[0].teacher).toBe('Teacher');
});

test('what is next, with the date of a booked test', () => {
  const lines = nextLines(
    [
      { kind: 'juz_test', slot: 1, juz: 5, quarters: [1, 2, 3, 4], due_on: '2027-01-09' },
      { kind: 'dhor', slot: 1, juz: 2, quarters: [1, 2], is_repeat: true },
      { kind: 'sabaq_para', slot: 1, juz: 5, page_from: 82, page_to: null },
      { kind: 'sabaq', slot: 1, start_surah: 4, start_ayah: 77 },
    ],
    '2027-01-06',
  );
  expect(lines).toEqual([
    { name: 'Sabaq', portion: 'From An-Nisa 77' },
    { name: 'Sabaq para', portion: 'Juz 5, page 82 to the latest sabaq' },
    { name: 'Dhor', portion: 'First half of Juz 2 again' },
    { name: 'Juz test', portion: 'Juz 5, on Saturday 9 January' },
  ]);
});
