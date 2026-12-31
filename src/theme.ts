// The look of the app, from section 6 of docs/SPEC.md.
// The idea: a printed form filled in with a pen. Grey is the form, blue is what was entered.
// Green, yellow and red are only ever used for results, and always next to a word.

export const colors = {
  paper: '#F1F4F8', // screen background
  card: '#FFFFFF', // cards, empty marks, inputs
  ink: '#1B2333', // main text
  quiet: '#4F596E', // secondary text
  rule: '#D3DAE5', // dividers
  edge: '#B4BECE', // borders of buttons, inputs and marks
  pen: '#213F9E', // main buttons, anything chosen or entered
  penTint: '#E0E7F8', // entered portions, finished juz
  good: '#1B7A43',
  goodTint: '#DCF2E3',
  mistakes: '#FFC93C', // carries ink text, never white
  mistakesTint: '#FFF1C7',
  mistakesInk: '#6B4E00', // words on mistakesTint
  fail: '#B3261E',
  failTint: '#FADCD9',
} as const;

/** One font family per weight: Android does not pick a weight out of a custom family. */
export const fonts = {
  regular: 'IBMPlexSans_400Regular',
  medium: 'IBMPlexSans_500Medium',
  semibold: 'IBMPlexSans_600SemiBold',
} as const;

/** Sizes at the phone's normal text setting. The phone scales them from there. */
export const textSizes = {
  title: 23,
  studentName: 20,
  heading: 17,
  body: 16,
  control: 15,
  label: 13,
  small: 12,
} as const;

export const spacing = { xs: 4, s: 8, m: 12, l: 16, xl: 24 } as const;

export const corners = { control: 8, card: 10 } as const;

/** Smallest heights of things people tap. Always use them as minHeight, so large text can grow. */
export const touch = { target: 48, result: 72 } as const;
