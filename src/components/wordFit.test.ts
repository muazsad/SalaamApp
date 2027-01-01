import { mayBreak, wordFit } from './wordFit';

describe('how much smaller a text has to be for its longest word', () => {
  const fit = (text: string, ...lines: [string, number][]) => wordFit(text, lines.map(([line, width]) => ({ text: line, width })));

  test('not at all when every line ends with a whole word', () => {
    expect(fit('Write an announcement', ['Write an ', 240], ['announcement', 280])).toBe(1);
    expect(fit('Write an announcement', ['Write an', 230], ['announcement', 280])).toBe(1); // without the space
    expect(fit('From Al-Baqarah 76', ['From Al-', 160], ['Baqarah 76', 250])).toBe(1);
    expect(fit('Good', ['Good', 100])).toBe(1);
    expect(fit('')).toBe(1);
  });

  test('by what the rest of the word takes', () => {
    expect(fit('Announcements', ['Announcem', 270], ['ents', 90])).toBeCloseTo(270 / 360);
  });

  test('by the longest word, whatever stands beside it and after it', () => {
    // The 8 letters and spaces of the second line are 25 wide each.
    expect(fit('Abdurrahman is in class Correspondence', ['Abdurrahm', 300], ['an is in', 200], ['class', 150], ['Correspon', 300], ['dence', 150])).toBeCloseTo(300 / 450);
  });

  test('also when the word takes three lines', () => {
    expect(fit('Announcements', ['Anno', 100], ['unce', 100], ['ments', 90])).toBeCloseTo(100 / 290);
  });

  test('an email address may go on to the next line', () => {
    expect(fit('parent01@example.com', ['parent01@exam', 280], ['ple.com', 120])).toBe(1);
  });
});

test('only a long word or large text needs a closer look', () => {
  expect(mayBreak('Take the attendance', 17, 90)).toBe(true);
  expect(mayBreak('Who is here today', 17, 90)).toBe(false);
  expect(mayBreak('Who is here today', 57, 90)).toBe(true);
  expect(mayBreak('a-b-c-d-e-f-g-h', 17, 90)).toBe(false);
});
