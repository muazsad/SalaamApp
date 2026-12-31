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
  ['main text on the background', colors.ink, colors.paper],
  ['secondary text on the background', colors.quiet, colors.paper],
  ['secondary text on a card', colors.quiet, colors.card],
  ['a main button', colors.card, colors.pen],
  ['something chosen', colors.pen, colors.penTint],
  ['the Good button', colors.card, colors.good],
  ['the Good mark', colors.good, colors.goodTint],
  ['the Mistakes button', colors.ink, colors.mistakes],
  ['the Mistakes mark', colors.mistakesInk, colors.mistakesTint],
  ['the Fail button', colors.card, colors.fail],
  ['the Fail mark', colors.fail, colors.failTint],
])('%s can be read', (_name, text, background) => {
  expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
});
