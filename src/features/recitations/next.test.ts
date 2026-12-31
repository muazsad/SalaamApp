import surahs from '@/features/quran/surahs.json';

import {
  ayahAfter,
  changesNext,
  hasSecondDhor,
  lastPageToFill,
  nextAfterDelete,
  nextDhor,
  nextJuzTest,
  nextSabaq,
  nextSabaqPara,
  type Dhor,
  type FinishedJuz,
  type Sabaq,
  type SabaqPara,
} from './next';
import { nextText } from './wording';

const number = (name: string) => {
  const index = surahs.findIndex((surah) => surah.name === name);
  if (index === -1) throw new Error(`No surah is called ${name}.`);
  return index + 1;
};

const sabaq = (from: string, start_ayah: number, to: string, end_ayah: number, ends_partway = false): Sabaq => ({
  kind: 'sabaq',
  start_surah: number(from),
  start_ayah,
  end_surah: number(to),
  end_ayah,
  ends_partway,
});
const dhor = (juz: number, ...quarters: number[]): Dhor => ({ kind: 'dhor', juz, quarters });
const from = (name: string, start_ayah: number) => ({
  kind: 'sabaq',
  start_surah: number(name),
  start_ayah,
  end_surah: null,
  end_ayah: null,
  is_repeat: false,
});

describe('next sabaq, worked cases', () => {
  const nisa = sabaq('An-Nisa', 75, 'An-Nisa', 76);

  test('An-Nisa 75 to 76, Good', () => {
    const next = nextSabaq(nisa, 'good', 'forward');
    expect(next).toEqual(from('An-Nisa', 77));
    expect(nextText(next!)).toBe('From An-Nisa 77');
  });

  test('An-Nisa 75 to 76, Mistakes', () => {
    expect(nextSabaq(nisa, 'mistakes', 'forward')).toEqual(from('An-Nisa', 77));
  });

  test('An-Nisa 75 to 76, Fail', () => {
    const next = nextSabaq(nisa, 'fail', 'forward');
    expect(next).toEqual({ kind: 'sabaq', start_surah: 4, start_ayah: 75, end_surah: 4, end_ayah: 76, is_repeat: true });
    expect(nextText(next!)).toBe('An-Nisa 75 to 76 again');
  });

  test('An-Nisa 170 to 176, forwards, Good', () => {
    const next = nextSabaq(sabaq('An-Nisa', 170, 'An-Nisa', 176), 'good', 'forward');
    expect(next).toEqual(from("Al-Ma'idah", 1));
    expect(nextText(next!)).toBe("From Al-Ma'idah 1");
  });

  test('Al-Falaq 1 to 5, backwards, Good', () => {
    const next = nextSabaq(sabaq('Al-Falaq', 1, 'Al-Falaq', 5), 'good', 'backward');
    expect(next).toEqual(from('Al-Ikhlas', 1));
    expect(nextText(next!)).toBe('From Al-Ikhlas 1');
  });

  test('Al-Baqarah 282, stopped partway, Good', () => {
    const next = nextSabaq(sabaq('Al-Baqarah', 282, 'Al-Baqarah', 282, true), 'good', 'forward');
    expect(next).toEqual({ kind: 'sabaq', start_surah: 2, start_ayah: 282, end_surah: 2, end_ayah: 282, is_repeat: false });
    expect(nextText(next!)).toBe('The rest of Al-Baqarah 282');
  });

  test('An-Nas 1 to 6, forwards, Good: nothing left', () => {
    expect(nextSabaq(sabaq('An-Nas', 1, 'An-Nas', 6), 'good', 'forward')).toBeNull();
  });
});

describe('next sabaq, edges', () => {
  test('backwards still goes up through the ayahs inside a surah', () => {
    expect(nextSabaq(sabaq('Al-Falaq', 1, 'Al-Falaq', 3), 'good', 'backward')).toEqual(from('Al-Falaq', 4));
  });

  test('a passage that crossed surahs backwards goes on from its end', () => {
    expect(nextSabaq(sabaq('An-Nas', 1, 'Al-Falaq', 3), 'good', 'backward')).toEqual(from('Al-Falaq', 4));
    expect(nextSabaq(sabaq('An-Nas', 1, 'Al-Falaq', 5), 'mistakes', 'backward')).toEqual(from('Al-Ikhlas', 1));
  });

  test('a passage that crossed surahs is repeated whole after a Fail', () => {
    const next = nextSabaq(sabaq('An-Nas', 1, 'Al-Falaq', 5), 'fail', 'backward');
    expect(nextText(next!)).toBe('An-Nas 1 to Al-Falaq 5 again');
  });

  test('stopping partway through a longer passage leaves only the rest of its last ayah', () => {
    const next = nextSabaq(sabaq('Al-Baqarah', 280, 'Al-Baqarah', 282, true), 'mistakes', 'forward');
    expect(nextText(next!)).toBe('The rest of Al-Baqarah 282');
  });

  test('stopping partway through the last ayah of a surah does not move to the next surah yet', () => {
    const next = nextSabaq(sabaq('An-Nas', 1, 'An-Nas', 6, true), 'good', 'forward');
    expect(nextText(next!)).toBe('The rest of An-Nas 6');
  });

  test('a Fail after stopping partway repeats the same ayahs, not the rest', () => {
    const next = nextSabaq(sabaq('Al-Baqarah', 282, 'Al-Baqarah', 282, true), 'fail', 'forward');
    expect(nextText(next!)).toBe('Al-Baqarah 282 again');
  });

  test('backwards ends at the first surah', () => {
    const last = surahs[0].letters.length;
    expect(ayahAfter({ surah: 1, ayah: last }, 'backward')).toBeNull();
    expect(ayahAfter({ surah: 1, ayah: last }, 'forward')).toEqual({ surah: 2, ayah: 1 });
  });
});

describe('next sabaq para', () => {
  const pages: SabaqPara = { kind: 'sabaq_para', juz: 5, page_from: 82, page_to: 89 };

  test.each(['good', 'mistakes'] as const)('after %s, the same first page up to the latest sabaq', (result) => {
    const next = nextSabaqPara(pages, result);
    expect(next).toEqual({ kind: 'sabaq_para', juz: 5, page_from: 82, page_to: null, is_repeat: false });
    expect(nextText(next)).toBe('Juz 5, page 82 to the latest sabaq');
  });

  test('after Fail, the same pages', () => {
    const next = nextSabaqPara(pages, 'fail');
    expect(next).toEqual({ ...pages, is_repeat: true });
    expect(nextText(next)).toBe('Juz 5, pages 82 to 89 again');
  });

  test('the form fills in the last page from last time', () => {
    expect(lastPageToFill(nextSabaqPara(pages, 'good'), pages)).toBe(89);
    expect(lastPageToFill(nextSabaqPara(pages, 'fail'), pages)).toBe(89);
  });

  test('the form asks for the last page when last time does not fit', () => {
    const next = nextSabaqPara(pages, 'good');
    expect(lastPageToFill(next, null)).toBeNull();
    expect(lastPageToFill(next, { ...pages, juz: 4 })).toBeNull();
    expect(lastPageToFill(next, { ...pages, page_from: 70, page_to: 80 })).toBeNull();
    expect(lastPageToFill(next, { ...pages, page_from: 80, page_to: 82 })).toBe(82); // just reaches the first page
  });
});

const finished: FinishedJuz[] = [
  { juz: 1, daysSinceHeard: 2 },
  { juz: 2, daysSinceHeard: 6 },
  { juz: 3, daysSinceHeard: 5 },
  { juz: 4, daysSinceHeard: 1 },
  { juz: 30, daysSinceHeard: 2 },
];
const next = (juz: number, quarters: number[], is_repeat = false) => ({ kind: 'dhor', juz, quarters, is_repeat });

describe('next dhor, worked cases', () => {
  test('Juz 2, 1st quarter, Good', () => {
    expect(nextDhor(dhor(2, 1), 'good', finished, null)).toEqual(next(2, [2]));
  });
  test('Juz 2, first half, Good', () => {
    expect(nextDhor(dhor(2, 1, 2), 'good', finished, null)).toEqual(next(2, [3, 4]));
  });
  test('Juz 2, second half, Good', () => {
    expect(nextDhor(dhor(2, 3, 4), 'good', finished, null)).toEqual(next(3, [1, 2]));
  });
  test('Juz 2, full, with the other dhor set to Juz 3, Good', () => {
    expect(nextDhor(dhor(2, 1, 2, 3, 4), 'good', finished, 3)).toEqual(next(1, [1, 2, 3, 4]));
  });
  test('Juz 2, first half, Fail', () => {
    const again = nextDhor(dhor(2, 1, 2), 'fail', finished, null);
    expect(again).toEqual(next(2, [1, 2], true));
    expect(nextText(again)).toBe('First half of Juz 2 again');
  });
  test('Juz 30, full, with no other juz finished, Good', () => {
    const only = [{ juz: 30, daysSinceHeard: 2 }];
    expect(nextDhor(dhor(30, 1, 2, 3, 4), 'good', only, null)).toEqual(next(30, [1, 2, 3, 4]));
  });
});

describe('next dhor, edges', () => {
  test('Mistakes moves on just like Good', () => {
    expect(nextDhor(dhor(2, 1), 'mistakes', finished, null)).toEqual(next(2, [2]));
    expect(nextDhor(dhor(2, 3, 4), 'mistakes', finished, null)).toEqual(next(3, [1, 2]));
  });

  test('takes as many quarters as are left in the juz', () => {
    expect(nextDhor(dhor(2, 1, 2, 3), 'good', finished, null)).toEqual(next(2, [4]));
    expect(nextDhor(dhor(2, 1, 3), 'good', finished, null)).toEqual(next(2, [4]));
  });

  test('quarters tapped in any order give the same answer', () => {
    expect(nextDhor(dhor(2, 2, 1), 'good', finished, null)).toEqual(next(2, [3, 4]));
  });

  test('a juz never heard has waited longest, and the lower one goes first', () => {
    const some = [...finished, { juz: 9, daysSinceHeard: null }, { juz: 7, daysSinceHeard: null }];
    expect(nextDhor(dhor(2, 4), 'good', some, null)).toEqual(next(7, [1]));
    expect(nextDhor(dhor(2, 4), 'good', some, 7)).toEqual(next(9, [1]));
  });

  test('on a tie the lower juz goes first, whatever order the list is in', () => {
    const tied = [
      { juz: 30, daysSinceHeard: 8 },
      { juz: 1, daysSinceHeard: 8 },
      { juz: 12, daysSinceHeard: 8 },
    ];
    expect(nextDhor(dhor(2, 4), 'good', tied, null)).toEqual(next(1, [1]));
  });

  test('with nothing else to choose, repeats the same juz from its first quarter', () => {
    const two = [
      { juz: 29, daysSinceHeard: 3 },
      { juz: 30, daysSinceHeard: 2 },
    ];
    expect(nextDhor(dhor(30, 3, 4), 'good', two, 29)).toEqual(next(30, [1, 2]));
    expect(nextDhor(dhor(30, 3, 4), 'good', [], null)).toEqual(next(30, [1, 2]));
  });

  test('leaves the list it was given in its own order', () => {
    const list = [...finished];
    nextDhor(dhor(2, 4), 'good', list, null);
    expect(list).toEqual(finished);
  });
});

describe('next juz test', () => {
  const taken = { kind: 'juz_test', juz: 5, quarters: [1, 2, 3, 4] } as const;

  test('nothing after Good or Mistakes, until a test is booked', () => {
    expect(nextJuzTest({ ...taken, quarters: [1, 2, 3, 4] }, 'good')).toBeNull();
    expect(nextJuzTest({ ...taken, quarters: [1, 2, 3, 4] }, 'mistakes')).toBeNull();
  });

  test('the same juz after Fail, in full and with the date left for the teacher', () => {
    const again = nextJuzTest({ ...taken, quarters: [1, 2] }, 'fail');
    expect(again).toEqual({ kind: 'juz_test', juz: 5, quarters: [1, 2, 3, 4], is_repeat: true, due_on: null });
    expect(nextText(again!)).toBe('Juz 5 again');
  });
});

describe('which days change what is next', () => {
  test('today does, and a past day does not', () => {
    expect(changesNext('2027-01-06', '2027-01-06')).toBe(true);
    expect(changesNext('2027-01-05', '2027-01-06')).toBe(false);
  });

  test("deleting today's record puts its portion back as next", () => {
    expect(nextText(nextAfterDelete(sabaq('An-Nisa', 75, 'An-Nisa', 76)))).toBe('An-Nisa 75 to 76');
    expect(nextAfterDelete({ kind: 'sabaq_para', juz: 5, page_from: 82, page_to: 89 })).toEqual({
      kind: 'sabaq_para',
      juz: 5,
      page_from: 82,
      page_to: 89,
      is_repeat: false,
    });
    expect(nextAfterDelete(dhor(2, 1, 2))).toEqual(next(2, [1, 2]));
    expect(nextText(nextAfterDelete({ kind: 'juz_test', juz: 5, quarters: [1, 2, 3, 4] }))).toBe('Juz 5');
  });

  test('a deleted single ayah comes back whole, not as the rest of it', () => {
    expect(nextText(nextAfterDelete(sabaq('An-Nisa', 75, 'An-Nisa', 75)))).toBe('From An-Nisa 75');
  });
});

test('the second dhor is asked for only when one is set as next', () => {
  expect(hasSecondDhor([{ kind: 'sabaq', slot: 1 }, { kind: 'dhor', slot: 1 }])).toBe(false);
  expect(hasSecondDhor([{ kind: 'dhor', slot: 1 }, { kind: 'dhor', slot: 2 }])).toBe(true);
});
