// The look of the app, from section 6 of docs/SPEC.md.
// The idea: beads on a thread. A hollow bead is open, a filled one is chosen or done, on plain white.
// Green, yellow and red are only ever used for results, and always next to a word.

export const colors = {
  paper: '#FFFFFF', // the background of everything
  ink: '#0B2530', // main text
  quiet: '#3E5A65', // secondary text
  thread: '#00566F', // the thread, beads, main buttons, headings, anything to tap or chosen
  wash: '#CDE8EE', // hairlines, and a button that cannot be pressed yet
  faint: '#9DB9C2', // the edge of what cannot be tapped now
  good: '#1B7A43',
  goodTint: '#DCF2E3',
  mistakes: '#FFC93C', // carries ink, never white
  mistakesTint: '#FFF1C7',
  mistakesInk: '#6B4E00', // words about mistakes
  fail: '#B3261E',
  failTint: '#FADCD9',
} as const;

/** One font family per weight: Android does not pick a weight out of a custom family. */
export const fonts = {
  regular: 'ReadexPro_400Regular',
  medium: 'ReadexPro_500Medium',
  semibold: 'ReadexPro_600SemiBold',
} as const;

/** What is read first. Markazi Text looks small for its size, so its numbers are large. */
export const display = {
  title: { size: 42, font: 'MarkaziText_700Bold' },
  portion: { size: 34, font: 'MarkaziText_700Bold' }, // what is recited
  name: { size: 28, font: 'MarkaziText_600SemiBold' }, // names and portions in a list
  heading: { size: 26, font: 'MarkaziText_700Bold' },
} as const;

/** Sizes at the phone's normal text setting. The phone scales them from there. */
export const textSizes = { control: 17, body: 16, label: 15, small: 13 } as const;

export const spacing = { xs: 4, s: 8, m: 12, l: 20, xl: 32 } as const;

/** How thick the thread is, also around a bead and a button, and where it joins what is chosen. */
export const line = { thread: 2, run: 12 } as const;

/** Round ends, also for a button that grew with large text. */
export const corners = { round: 28, box: 24 } as const;

/** Smallest heights of things people tap. Always use them as minHeight, so large text can grow. */
export const touch = { target: 48, result: 72 } as const;
