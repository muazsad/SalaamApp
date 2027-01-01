import type { Day } from '@/lib/dates';

/** The form that a parent signed. */
export type How = 'enrollment_form' | 'later_form';

/** What an admin copies from the form. */
export type AgreementRow = { agreed_on: Day; how: How; wording: string };

export type Agreement = AgreementRow & {
  id: string;
  /** How it goes with the text that confirms it. "not_sent" has given up, and "failed" went out and did not arrive. */
  confirmation: 'waiting' | 'sent' | 'not_sent' | 'failed';
  /** Null while it holds. Otherwise why it ended: a STOP, an admin who took it back, or another number. */
  ended_by: 'stop' | 'school' | 'new_number' | null;
  ended_at: string | null;
};

/** The words that a parent signs, under the name that is printed on the form. */
export type Wording = { version: string; words: string };

/** How it stands with texts to one parent. */
export type Texts = {
  /** Whether the school sends texts at all. Nobody can change that in the app. */
  is_on: boolean;
  /** The one that holds, or the last one that ended. */
  agreement: Agreement | null;
  /** When their number replied STOP, and has not replied START since. */
  stopped_at: string | null;
  /** Those that the school has adopted, the newest first. */
  wordings: Wording[];
};
