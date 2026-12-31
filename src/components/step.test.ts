import { readNumber, stepDown, stepUp } from './step';

const lines = { min: 1, max: 500 };
const mistakes = { min: 0, max: 999 };

test('plus adds one and stops at the largest value', () => {
  expect(stepUp(6, lines)).toBe(7);
  expect(stepUp(500, lines)).toBe(500);
});

test('minus takes one away and stops at the smallest value', () => {
  expect(stepDown(6, lines)).toBe(5);
  expect(stepDown(1, lines)).toBe(1);
  expect(stepDown(1, mistakes)).toBe(0);
});

test('the first tap on plus counts as one, and minus never turns "not counted" into zero', () => {
  expect(stepUp(null, mistakes)).toBe(1);
  expect(stepUp(null, { min: 82, max: 89 })).toBe(82);
  expect(stepDown(null, mistakes)).toBeNull();
});

test('a typed number counts only when it is whole and in the range', () => {
  const pages = { min: 1, max: 2000 };
  expect(readNumber(' 82 ', pages)).toBe(82);
  for (const text of ['', '0', '2001', '8.5', '-3', 'abc']) expect(readNumber(text, pages)).toBeNull();
});
