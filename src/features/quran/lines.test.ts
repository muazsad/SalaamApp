import { SURAH_NAMES } from '../../../supabase/functions/_shared/surah-names';

import { ayahCount, estimateLines, PAGES, passage } from './lines';
import surahs from './surahs.json';

const number = (name: string) => {
  const index = surahs.findIndex((surah) => surah.name === name);
  if (index === -1) throw new Error(`No surah is called ${name}.`);
  return index + 1;
};
const at = (name: string, ayah: number) => ({ surah: number(name), ayah });

describe('the Quran index', () => {
  test('has the totals the script in Appendix B must print', () => {
    const letters = surahs.flatMap((surah) => surah.letters);
    expect(surahs).toHaveLength(114);
    expect(letters).toHaveLength(6236);
    expect(letters.reduce((a, b) => a + b)).toBe(325386);
  });

  test('gives the messages the same names as the app', () => {
    expect(SURAH_NAMES).toEqual(surahs.map((surah) => surah.name));
  });
});

describe('estimated lines, worked cases', () => {
  test.each([
    ['Al-Mulk 1 to 5', at('Al-Mulk', 1), at('Al-Mulk', 5), 8, 7, 7],
    ['An-Nisa 71 to 74', at('An-Nisa', 71), at('An-Nisa', 74), 9, 7, 7],
    ['An-Nisa 75 to 76', at('An-Nisa', 75), at('An-Nisa', 76), 8, 6, 6],
    ['Ya-Sin 1 to 12', at('Ya-Sin', 1), at('Ya-Sin', 12), 12, 10, 9],
    ['Al-Kahf 1 to 10', at('Al-Kahf', 1), at('Al-Kahf', 10), 14, 11, 11],
    ['Al-Baqarah 282', at('Al-Baqarah', 282), at('Al-Baqarah', 282), 18, 15, 14],
    ['An-Nas 1 back to Al-Falaq 5', at('An-Nas', 1), at('Al-Falaq', 5), 5, 4, 4],
  ])('%s', (_, start, end, on13, on15, on16) => {
    expect(estimateLines(start, end, 13)).toBe(on13);
    expect(estimateLines(start, end, 15)).toBe(on15);
    expect(estimateLines(start, end, 16)).toBe(on16);
  });
});

describe('estimated lines, edges', () => {
  test('another print gets no estimate', () => {
    expect(estimateLines(at('Al-Mulk', 1), at('Al-Mulk', 5), null)).toBeNull();
    expect(estimateLines(at('Al-Mulk', 1), at('Al-Mulk', 5), 12)).toBeNull();
  });

  test('every print the database accepts gets an estimate', () => {
    expect(Object.keys(PAGES).map(Number)).toEqual([9, 13, 14, 15, 16, 17]);
    for (const print of Object.keys(PAGES).map(Number)) {
      expect(estimateLines(at('Al-Mulk', 1), at('Al-Mulk', 5), print)).toBeGreaterThan(0);
    }
  });

  test('the shortest ayah still counts as one line', () => {
    expect(estimateLines(at('Ya-Sin', 1), at('Ya-Sin', 1), 15)).toBe(1);
  });
});

describe('passage', () => {
  test('runs forwards into the next surah', () => {
    expect(passage(at('Al-Falaq', 5), at('An-Nas', 2))).toEqual([at('Al-Falaq', 5), at('An-Nas', 1), at('An-Nas', 2)]);
  });

  test('works backwards through surahs, with each surah still read from its first ayah', () => {
    const ayahs = passage(at('An-Nas', 5), at('Al-Ikhlas', 2));
    expect(ayahs).toEqual([
      at('An-Nas', 5),
      at('An-Nas', 6),
      ...[1, 2, 3, 4, 5].map((ayah) => at('Al-Falaq', ayah)),
      at('Al-Ikhlas', 1),
      at('Al-Ikhlas', 2),
    ]);
    expect(ayahCount(number('Al-Falaq'))).toBe(5);
  });
});
