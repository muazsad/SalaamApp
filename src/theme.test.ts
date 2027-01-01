import { colors } from './theme';

/** Contrast between two colours, as defined by WCAG 2: from 1 (none) to 21. */
function contrast(a: string, b: string): number {
  const [light, dark] = [a, b].map(luminance).sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const c = parseInt(hex.slice(at, at + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// 4.5 is the WCAG AA minimum for normal text.
test.each([
  ['main text', colors.ink, colors.paper],
  ['secondary text', colors.quiet, colors.paper],
  ['a heading, or something to tap', colors.thread, colors.paper],
  ['a main button, or a filled bead', colors.paper, colors.thread],
  ['a button that cannot be pressed yet', colors.quiet, colors.wash],
  ['the Good button and mark', colors.paper, colors.good],
  ['the Good button when another is chosen', colors.good, colors.goodTint],
  ['the word Good', colors.good, colors.paper],
  ['the Mistakes button and mark', colors.ink, colors.mistakes],
  ['the Mistakes button when another is chosen', colors.mistakesInk, colors.mistakesTint],
  ['the word Mistakes', colors.mistakesInk, colors.paper],
  ['the Fail button and mark', colors.paper, colors.fail],
  ['the Fail button when another is chosen', colors.fail, colors.failTint],
  ['the word Fail', colors.fail, colors.paper],
])('%s can be read', (_name, text, background) => {
  expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
});

// 3 is the WCAG AA minimum for the edge of a control and for a mark.
test('a hollow bead can be seen', () => {
  expect(contrast(colors.thread, colors.paper)).toBeGreaterThanOrEqual(3);
});
