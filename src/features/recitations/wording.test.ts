import { mistakesText, portionText, RESULT_WORDS, type Portion } from './wording';

const sabaq = (start_surah: number, start_ayah: number, end_surah: number, end_ayah: number, ends_partway = false): Portion => ({
  kind: 'sabaq',
  start_surah,
  start_ayah,
  end_surah,
  end_ayah,
  ends_partway,
});
const dhor = (...quarters: number[]): Portion => ({ kind: 'dhor', juz: 2, quarters });

describe('words for results', () => {
  test.each([
    ['good', 'Good', 'Good'],
    ['mistakes', 'Mistakes', 'Passed with mistakes'],
    ['fail', 'Fail', 'To repeat'],
  ] as const)('%s', (result, teachers, parents) => {
    expect(RESULT_WORDS[result]).toEqual({ teachers, parents });
  });
});

describe('wording of portions, worked cases', () => {
  test.each<[string, Portion, string]>([
    ['4:75 to 4:76', sabaq(4, 75, 4, 76), 'An-Nisa 75 to 76'],
    ['4:75 only', sabaq(4, 75, 4, 75), 'An-Nisa 75'],
    ['113:1 to 114:6', sabaq(113, 1, 114, 6), 'Al-Falaq 1 to An-Nas 6'],
    ['2:282, stopped partway', sabaq(2, 282, 2, 282, true), 'Al-Baqarah 282 (in part)'],
    ['Juz 5, pages 82 to 89', { kind: 'sabaq_para', juz: 5, page_from: 82, page_to: 89 }, 'Juz 5, pages 82 to 89'],
    ['Juz 2, all quarters', dhor(1, 2, 3, 4), 'Juz 2'],
    ['Juz 2, quarters 1 and 2', dhor(1, 2), 'First half of Juz 2'],
    ['Juz 2, quarters 1 to 3', dhor(1, 2, 3), 'First three quarters of Juz 2'],
    ['Juz 2, quarter 1', dhor(1), '1st quarter of Juz 2'],
    ['Juz 2, quarters 1 and 3', dhor(1, 3), '1st and 3rd quarters of Juz 2'],
  ])('%s', (_, portion, text) => {
    expect(portionText(portion)).toBe(text);
  });
});

describe('wording of portions, edges', () => {
  test.each<[string, Portion, string]>([
    ['backwards', sabaq(114, 1, 113, 5), 'An-Nas 1 to Al-Falaq 5'],
    ['the same ayah number in two surahs', sabaq(113, 1, 114, 1), 'Al-Falaq 1 to An-Nas 1'],
    ['one page', { kind: 'sabaq_para', juz: 5, page_from: 82, page_to: 82 }, 'Juz 5, page 82'],
    ['the second half', dhor(3, 4), 'Second half of Juz 2'],
    ['the last quarter', dhor(4), '4th quarter of Juz 2'],
    ['three quarters with a gap', dhor(1, 2, 4), '1st, 2nd and 4th quarters of Juz 2'],
    ['quarters saved out of order', dhor(2, 1), 'First half of Juz 2'],
    ['a juz test', { kind: 'juz_test', juz: 5, quarters: [1, 2, 3, 4] }, 'Juz 5'],
  ])('%s', (_, portion, text) => {
    expect(portionText(portion)).toBe(text);
  });

  test('an incomplete portion is an error, never half a sentence', () => {
    expect(() => portionText({ kind: 'sabaq', start_surah: 4, start_ayah: 75 })).toThrow('incomplete');
    expect(() => portionText(sabaq(115, 1, 115, 2))).toThrow('incomplete');
    expect(() => portionText(dhor())).toThrow('incomplete');
  });
});

test('mistakes that were not counted show nothing, which is not the same as zero', () => {
  expect(mistakesText(null)).toBeNull();
  expect(mistakesText(0)).toBe('0 mistakes');
  expect(mistakesText(1)).toBe('1 mistake');
  expect(mistakesText(3)).toBe('3 mistakes');
});
