// The words of the early warnings, from section 15 of docs/SPEC.md.

import { listed } from '@/features/people/wording';

import type { Warning } from './types';

const MOST_JUZ = 3; // as many as fit on a line. The rest are counted.

const KINDS = { sabaq: 'sabaq', sabaq_para: 'sabaq para', dhor: 'dhor', juz_test: 'juz test' };

function juzText(unheard: readonly number[]): string {
  const more = unheard.length - MOST_JUZ;
  return more > 1 ? `Juz ${unheard.slice(0, MOST_JUZ).join(', ')} and ${more} more` : `Juz ${listed(unheard.map(String))}`;
}

/** "No new sabaq for 8 school days. Juz 3 and 5 not heard for more than 21 school days." */
export function warningText({ last_sabaq, no_sabaq, unheard, fails }: Warning): string {
  const all: string[] = [];
  if (no_sabaq !== null) all.push(`No ${last_sabaq === null ? 'sabaq yet' : 'new sabaq'} for ${no_sabaq} school days`);
  if (fails.length > 0) all.push(`Three Fails in a row in ${listed(fails.map((kind) => KINDS[kind]))}`);
  if (unheard.length > 0) all.push(`${juzText(unheard)} not heard for more than 21 school days`);
  return all.join('. ');
}

/** Who has stopped, or is stuck, comes before someone who only has an old juz to go over. The rest of the order stays. */
export function urgentFirst(warnings: readonly Warning[]): Warning[] {
  const isUrgent = ({ no_sabaq, fails }: Warning) => no_sabaq !== null || fails.length > 0;
  return [...warnings.filter(isUrgent), ...warnings.filter((one) => !isUrgent(one))];
}
