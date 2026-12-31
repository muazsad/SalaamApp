import { describeNext, describePortion, type NextPortion, type Portion } from '../../../supabase/functions/_shared/describe';
import { SURAH_NAMES } from '../../../supabase/functions/_shared/surah-names';

export { inOrder, nameOf, NO_NAME, RESULT_WORDS } from '../../../supabase/functions/_shared/describe';
export type { Kind, NextPortion, Portion, Result } from '../../../supabase/functions/_shared/describe';

/** "An-Nisa 75 to 76" */
export const portionText = (portion: Portion) => describePortion(portion, SURAH_NAMES);

/** "From An-Nisa 77" */
export const nextText = (next: NextPortion) => describeNext(next, SURAH_NAMES);

/** For staff only. Null means the teacher did not count, which is not zero, so nothing is shown. */
export function mistakesText(mistakes: number | null): string | null {
  if (mistakes === null) return null;
  return mistakes === 1 ? '1 mistake' : `${mistakes} mistakes`;
}
