import {
  asksForDate,
  ayahsOf,
  ayahTiles,
  chooseEnd,
  chooseStart,
  edit,
  isChanged,
  juzChoices,
  juzToStart,
  mayBeFinished,
  missing,
  saveInput,
  sinceText,
  startDraft,
  testText,
  toggleQuarter,
  whatNext,
  whatNextText,
  withFirstPage,
  type Draft,
  type FormFor,
} from './form';
import type { Part, Recitation, Student } from './types';

const TODAY = '2026-12-30';
const student: Student = {
  id: 'yusuf',
  full_name: 'Yusuf Example',
  comes: 'now', starts_at: '08:00:00', reported: false,
  lines_per_page: 15,
  current_juz: 5,
  surah_order: 'forward',
  finished_juz: [1, 2, 3, 4],
  attendance: 'present',
  alert: null,
  recitations: [],
  next: [
    { kind: 'sabaq', slot: 1, start_surah: 4, start_ayah: 75 },
    { kind: 'sabaq_para', slot: 1, juz: 5, page_from: 82, page_to: null },
    { kind: 'dhor', slot: 1, juz: 2, quarters: [1, 2] },
  ],
  heard: [
    { recitation_id: 'old', juz: 2, day: '2026-12-29' },
    { recitation_id: 'older', juz: 1, day: '2026-12-20' },
  ],
  last_para: { kind: 'sabaq_para', juz: 5, page_from: 82, page_to: 89 },
};
const form = (kind: Part['kind'], change: Partial<Student> = {}, day = TODAY, slot = 1): FormFor => ({
  student: { ...student, ...change },
  part: { kind, slot },
  day,
  today: TODAY,
});
const saved = (kind: Part['kind'], change: Partial<Recitation>): Recitation => ({
  id: 'saved',
  day: TODAY,
  kind,
  slot: 1,
  lines: null,
  result: 'good',
  note: null,
  mistakes: null,
  ...change,
});
const nextLine = (one: FormFor, draft: Draft) => whatNextText(whatNext(one, draft));

describe('sabaq', () => {
  const sabaq = form('sabaq');
  const opened = startDraft(sabaq);
  const upTo76 = chooseEnd(student, opened, { surah: 4, ayah: 76 });

  test('starts from what was set as next, and asks for the last ayah', () => {
    expect(opened).toMatchObject({ start: { surah: 4, ayah: 75 }, end: null, lines: null, result: null, mistakes: null });
    expect(missing(sabaq.part, opened)).toBe('Tap the last ayah');
  });

  test('the last ayah fills in the lines, then only the result is missing', () => {
    expect(upTo76.lines).toBe(6);
    expect(missing(sabaq.part, upTo76)).toBe('Choose a result');
    expect(missing(sabaq.part, edit(upTo76, { result: 'good' }))).toBeNull();
  });

  test('is sent the way save_recitation takes it, and not counted is null', () => {
    expect(saveInput(sabaq, edit(upTo76, { result: 'good', note: '  ' }))).toEqual({
      p_student_id: 'yusuf',
      p_day: TODAY,
      p_kind: 'sabaq',
      p_slot: 1,
      p_portion: { start_surah: 4, start_ayah: 75, end_surah: 4, end_ayah: 76, ends_partway: false, lines: 6 },
      p_mistakes: null,
      p_result: 'good',
      p_note: null,
      p_next: { kind: 'sabaq', start_surah: 4, start_ayah: 77, end_surah: null, end_ayah: null, is_repeat: false },
    });
  });

  test('zero mistakes is sent as zero', () => {
    expect(saveInput(sabaq, edit(upTo76, { result: 'mistakes', mistakes: 0 }))?.p_mistakes).toBe(0);
  });

  test('a portion to repeat is filled in to its last ayah', () => {
    const repeat = form('sabaq', { next: [{ kind: 'sabaq', slot: 1, start_surah: 4, start_ayah: 75, end_surah: 4, end_ayah: 76, is_repeat: true }] });
    expect(startDraft(repeat)).toMatchObject({ end: { surah: 4, ayah: 76 }, ends_partway: false, lines: 6 });
  });

  test("the teacher's lines stay until another ayah is tapped", () => {
    const corrected = edit(upTo76, { lines: 8 });
    expect(chooseEnd(student, corrected, { surah: 4, ayah: 76 }).lines).toBe(8);
    expect(chooseEnd(student, corrected, { surah: 4, ayah: 77 }).lines).not.toBe(8);
  });

  test('another first ayah keeps the last one only when it is still ahead in that surah', () => {
    expect(chooseStart(student, upTo76, { surah: 4, ayah: 74 })).toMatchObject({ end: { ayah: 76 } });
    expect(chooseStart(student, upTo76, { surah: 4, ayah: 77 })).toMatchObject({ end: null, lines: null });
    expect(chooseStart(student, upTo76, { surah: 3, ayah: 1 })).toMatchObject({ end: null, lines: null });
    expect(chooseStart(student, upTo76, { surah: 4, ayah: 76 })).toMatchObject({ end: { ayah: 76 }, lines: 3 }); // one ayah
  });

  test('stopping partway belongs to the last ayah, and goes when that is asked again', () => {
    const partway = edit(upTo76, { ends_partway: true });
    expect(chooseStart(student, partway, { surah: 4, ayah: 74 }).ends_partway).toBe(true);
    expect(chooseStart(student, partway, { surah: 4, ayah: 77 }).ends_partway).toBe(false);
  });

  test('a surah has as many ayahs to choose from as in the mushaf', () => {
    expect(ayahsOf(1)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(ayahsOf(2)).toHaveLength(286);
  });

  test('another print has no estimate, so the lines are asked', () => {
    const other = form('sabaq', { lines_per_page: null });
    const draft = edit(chooseEnd(other.student, startDraft(other), { surah: 4, ayah: 76 }), { result: 'good' });
    expect(missing(other.part, draft)).toBe('Enter the lines');
    expect(saveInput(other, draft)).toBeNull();
    expect(missing(other.part, edit(draft, { lines: 6 }))).toBeNull();
  });

  test('a new student is asked for the first ayah', () => {
    const fresh = form('sabaq', { next: [] });
    expect(missing(fresh.part, startDraft(fresh))).toBe('Choose the first ayah');
  });

  test('at the end the teacher has to say what is next, or the old portion would stay', () => {
    const last = form('sabaq', { next: [{ kind: 'sabaq', slot: 1, start_surah: 114, start_ayah: 1 }] });
    const draft = edit(chooseEnd(student, startDraft(last), { surah: 114, ayah: 6 }), { result: 'good' });
    expect(whatNext(last, draft)).toEqual({ state: 'ask' });
    expect(saveInput(last, draft)).toBeNull();
    const chosen = edit(draft, { ownNext: { kind: 'sabaq', start_surah: 2, start_ayah: 1 } });
    expect(saveInput(last, chosen)?.p_next).toEqual({ kind: 'sabaq', start_surah: 2, start_ayah: 1 });
  });
});

describe('ayah tiles', () => {
  const start = (surah: number, ayah: number) => ({ ...startDraft(form('sabaq')), start: { surah, ayah } });

  test('15 at a time, with the lines up to each', () => {
    const { groups, more } = ayahTiles(student, start(4, 75), 15);
    expect(groups).toHaveLength(1);
    expect(groups[0].map(({ ayah }) => ayah)).toEqual([75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89]);
    expect(groups[0][1].lines).toBe(6);
    expect(more).toBe(true);
    expect(ayahTiles(student, start(4, 75), 30).groups[0]).toHaveLength(30);
  });

  test('one group per surah, in the order the student works', () => {
    const surahsFrom = (order: Student['surah_order']) =>
      ayahTiles({ ...student, surah_order: order }, start(113, 4), 15).groups.map(([first, ...rest]) => [first.surah, rest.length + 1]);
    expect(surahsFrom('forward')).toEqual([[113, 2], [114, 6]]);
    expect(surahsFrom('backward')).toEqual([[113, 2], [112, 4], [111, 5], [110, 3], [109, 1]]);
  });

  test('nothing more after the last ayah', () => expect(ayahTiles(student, start(114, 1), 15).more).toBe(false));

  test('everything from the start to the chosen ayah is marked, and always shown', () => {
    const far = chooseEnd(student, start(4, 75), { surah: 4, ayah: 95 });
    const tiles = ayahTiles(student, far, 15).groups.flat();
    expect(tiles).toHaveLength(30);
    expect(tiles.filter(({ selected }) => selected)).toHaveLength(21);
  });
});

describe('sabaq para', () => {
  const para = form('sabaq_para');

  test('the pages from last time are filled in, so only the result is missing', () => {
    const draft = startDraft(para);
    expect(draft).toMatchObject({ juz: 5, page_from: 82, page_to: 89 });
    expect(missing(para.part, draft)).toBe('Choose a result');
  });

  test('the last page moves along when the first one passes it', () => {
    expect(withFirstPage({ page_to: 89 }, 95)).toEqual({ page_from: 95, page_to: 95 });
    expect(withFirstPage({ page_to: 89 }, 80)).toEqual({ page_from: 80, page_to: 89 });
    expect(withFirstPage({ page_to: null }, 80)).toEqual({ page_from: 80, page_to: null });
    expect(withFirstPage({ page_to: 89 }, null)).toEqual({ page_from: null, page_to: 89 });
  });

  test('a last page before the first cannot be saved, and one page can', () => {
    expect(missing(para.part, edit(startDraft(para), { page_to: 81, result: 'good' }))).toBe('Enter the pages');
    expect(missing(para.part, edit(startDraft(para), { page_to: 82, result: 'good' }))).toBeNull();
  });
});

describe('dhor', () => {
  const dhor = form('dhor');

  test('is filled in with what was set as next', () => {
    expect(startDraft(dhor)).toMatchObject({ juz: 2, quarters: [1, 2] });
    expect(nextLine(dhor, edit(startDraft(dhor), { result: 'good' }))).toBe('Second half of Juz 2');
  });

  test('finished juz only, with the days since each was last heard', () => {
    expect(juzChoices(dhor).map((choice) => [choice.juz, sinceText(choice)])).toEqual([[1, '10 days'], [2, '1 day'], [3, 'Not heard'], [4, 'Not heard']]);
  });

  test('the record being corrected does not count as heard', () => {
    const correcting = form('dhor', {
      recitations: [saved('dhor', { juz: 3, quarters: [1] })],
      heard: [{ recitation_id: 'saved', juz: 3, day: TODAY }, ...student.heard],
    });
    expect(juzChoices(correcting).find(({ juz }) => juz === 3)?.daysSinceHeard).toBeNull();
    expect(juzChoices({ ...correcting, part: { kind: 'dhor', slot: 2 } }).find(({ juz }) => juz === 3)?.daysSinceHeard).toBe(0);
  });

  test('skips the juz set for the other dhor', () => {
    const two = form('dhor', { next: [...student.next, { kind: 'dhor', slot: 2, juz: 3, quarters: [1, 2, 3, 4] }] });
    expect(nextLine(two, edit(startDraft(two), { quarters: [3, 4], result: 'good' }))).toBe('First half of Juz 4');
  });

  test('quarters switch on and off, in order', () => {
    expect(toggleQuarter([3], 1)).toEqual([1, 3]);
    expect(toggleQuarter([1, 3], 3)).toEqual([1]);
  });
});

test('a dhor needs a juz and how much of it, and nothing is next before that', () => {
  const dhor = form('dhor');
  const good = edit(startDraft(dhor), { result: 'good' });
  const noJuz = edit(good, { juz: null });
  const noQuarters = edit(good, { quarters: [] });
  expect(missing(dhor.part, noJuz)).toBe('Choose a juz');
  expect(missing(dhor.part, noQuarters)).toBe('Choose how much of it');
  for (const draft of [noJuz, noQuarters]) {
    expect(whatNext(dhor, draft)).toEqual({ state: 'later' });
    expect(saveInput(dhor, draft)).toBeNull();
  }
});

describe('juz tests', () => {
  const test5 = form('juz_test', { next: [{ kind: 'juz_test', slot: 1, juz: 5, quarters: [1, 2, 3, 4], due_on: TODAY }] });
  const passed = edit(startDraft(test5), { result: 'mistakes' });

  test('the booked test is filled in, and the current juz can be chosen', () => {
    expect(startDraft(test5)).toMatchObject({ juz: 5, quarters: [1, 2, 3, 4] });
    expect(sinceText(juzChoices(test5).at(-1)!)).toBe('Current');
    expect(testText(test5.student)).toBe('Booked: Juz 5, Wednesday 30 December');
  });

  test('only a pass on the current juz asks whether it is finished', () => {
    expect(mayBeFinished(test5, passed)).toBe(true);
    expect(mayBeFinished(test5, edit(passed, { result: 'fail' }))).toBe(false);
    expect(mayBeFinished(test5, edit(passed, { juz: 4 }))).toBe(false);
    expect(mayBeFinished(form('dhor'), passed)).toBe(false);
  });

  test('nothing is next after a pass, and a Fail asks for a date', () => {
    expect(nextLine(test5, passed)).toBe('No test booked');
    const failed = edit(passed, { result: 'fail' });
    expect(asksForDate(whatNext(test5, failed))).toBe(true);
    const dated = edit(failed, { ownNext: { kind: 'juz_test', juz: 5, quarters: [1, 2, 3, 4], is_repeat: true, due_on: '2027-01-05' } });
    expect(asksForDate(whatNext(test5, dated))).toBe(false);
    expect(nextLine(test5, dated)).toBe('Juz 5 again, Tuesday 5 January');
  });

  test('suggests the juz to start next in the order the student works', () => {
    expect(juzToStart(student).likeliest).toBe(6);
    expect(juzToStart({ ...student, finished_juz: [2] }).likeliest).toBe(6); // not juz 1, which was skipped
    expect(juzToStart({ ...student, current_juz: 28, finished_juz: [29], surah_order: 'backward' }).likeliest).toBe(27);
    expect(juzToStart({ ...student, current_juz: 29, finished_juz: [30], surah_order: 'backward' }).likeliest).toBe(28);
    expect(juzToStart({ ...student, current_juz: 30, finished_juz: [1] }).likeliest).toBe(2);
    const everyOther = Array.from({ length: 30 }, (_, n) => n + 1).filter((juz) => juz !== 5);
    expect(juzToStart({ ...student, finished_juz: everyOther })).toEqual({ juz: [], likeliest: null });
  });
});

describe('correcting a saved record', () => {
  const record = saved('sabaq', { start_surah: 4, start_ayah: 75, end_surah: 4, end_ayah: 76, lines: 8, mistakes: 3, note: 'Fluent' });
  const own = { kind: 'sabaq', slot: 1, start_surah: 4, start_ayah: 90 } as const;
  const today = form('sabaq', { recitations: [record], next: [own] });

  test('opens as it was saved', () => {
    const draft = startDraft(today);
    expect(draft).toMatchObject({ lines: 8, mistakes: 3, note: 'Fluent', result: 'good' });
    expect(isChanged(draft, draft)).toBe(false);
  });

  test('a change to the note leaves what is next as the teacher set it', () => {
    expect(saveInput(today, edit(startDraft(today), { note: 'Well done' }))?.p_next).toMatchObject({ start_ayah: 90 });
  });

  test('a new result gives a new suggestion', () => {
    expect(nextLine(today, edit(startDraft(today), { result: 'fail' }))).toBe('An-Nisa 75 to 76 again');
  });

  test('an earlier day never touches what is next', () => {
    const past = form('sabaq', { recitations: [record], next: [own] }, '2026-12-28');
    const input = saveInput(past, edit(startDraft(past), { result: 'fail' }));
    expect(input).toMatchObject({ p_day: '2026-12-28', p_next: null });
  });
});
