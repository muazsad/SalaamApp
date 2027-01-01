// The words about a parent's agreement to get texts.

import { fullDate } from '@/features/children/days';
import { type Day, schoolToday } from '@/lib/dates';

import type { Agreement, How, Texts } from './types';

export const FORMS: readonly { id: How; label: string }[] = [
  { id: 'enrollment_form', label: 'The enrollment form' },
  { id: 'later_form', label: 'A form they signed later' },
];

/** Texts go to the United States and Canada only, which share their country code. The database checks the same. */
export const canGetTexts = (phone: string): boolean => /^\+1[2-9]\d{9}$/.test(phone);

const dayOf = (moment: string, { today, timeZone }: Where): string => fullDate(schoolToday(timeZone, new Date(moment)), today);
type Where = { today: Day; timeZone: string };

/** What they agreed to, such as "Agreed on Wednesday 6 January, on the enrollment form (January 2027)". */
export const agreedText = ({ agreed_on, how, wording }: Agreement, today: Day): string =>
  `Agreed on ${fullDate(agreed_on, today)}, on ${how === 'enrollment_form' ? 'the enrollment form' : 'a form they signed later'} (${wording}).`;

/** How it goes with the text that confirms the agreement. */
export function confirmationText({ confirmation }: Agreement, isOn: boolean): string {
  if (confirmation === 'sent') return 'They got a text that confirms it.';
  if (confirmation === 'not_sent') {
    return isOn
      ? 'The text that confirms it could not be sent, so they get no other texts. Please check the number with them, and then try again.'
      : 'The text that confirms it could not be sent. Please check the number with them. It can be sent again once the school sends texts.';
  }
  if (confirmation === 'failed') return 'The text that confirms it did not arrive. Please check the number with them.';
  return isOn ? 'A text that confirms it is on its way. Other texts start after it.' : 'They get a text that confirms it once the school starts texting.';
}

/** Why somebody who agreed gets no texts any more. */
export function endedText({ ended_by, ended_at }: Agreement, where: Where): string {
  const day = ended_at === null ? '' : ` on ${dayOf(ended_at, where)}`;
  if (ended_by === 'stop') return `They replied STOP${day}, so they get no texts.`;
  if (ended_by === 'new_number') return `Their number changed${day}. They agreed for the old one only, so they have to agree again.`;
  return `The agreement was taken back${day}.`;
}

/** What it takes to start again after a STOP. */
export const stoppedText = ({ stopped_at }: Texts, where: Where): string | null =>
  stopped_at === null
    ? null
    : `This number replied STOP on ${dayOf(stopped_at, where)}. To get texts again, they text START from that phone to the school’s number, and sign a form that day or later.`;
