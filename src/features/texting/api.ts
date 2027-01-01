// The agreement of a parent to get texts (section 23 of docs/SPEC.md). Only an admin reads and writes it, and all of it
// goes through database functions, which decide that. Nothing here sends a text.

import { rows, supabase } from '@/lib/supabase';

import { ChangedMeanwhile, NotAdmin, NotThere, NotValid, StoppedSince } from './problems';
import type { Agreement, AgreementRow, Texts } from './types';

const PROBLEMS: Record<string, new (message: string) => Error> = {
  '42501': NotAdmin,
  '22023': NotValid,
  P0002: NotThere,
  CP005: ChangedMeanwhile, // migration 0022
  CP006: StoppedSince,
};

/** Fails when the database refused, or when no answer came. */
async function done(request: PromiseLike<{ error: (Error & { code?: string }) | null }>): Promise<void> {
  const { error } = await request;
  if (!error) return;
  const Problem = PROBLEMS[error.code ?? ''];
  throw Problem ? new Problem(error.message) : error;
}

export async function getTexts(personId: string): Promise<Texts> {
  const [status, wordings] = await Promise.all([
    supabase.rpc('text_status', { p_profile_id: personId }),
    supabase.from('text_wordings').select('version, words').order('added_at', { ascending: false }).order('version'),
  ]);
  const [now] = rows(status);
  if (!now) throw new NotThere('This login is not there any more.');
  const { is_on, stopped_at, agreement_id, ...agreement } = now;
  // The types say that nothing here is ever empty, because a function cannot say so.
  return {
    is_on,
    stopped_at,
    agreement: (agreement_id as string | null) === null ? null : ({ id: agreement_id, ...agreement } as Agreement),
    wordings: rows(wordings),
  };
}

/** `phone` is the number on the screen: an agreement is for that one. With the same id again it is the same agreement. */
export const recordAgreement = (id: string, personId: string, phone: string, { agreed_on, how, wording }: AgreementRow): Promise<void> =>
  done(supabase.rpc('record_text_agreement', { p_id: id, p_profile_id: personId, p_phone: phone, p_agreed_on: agreed_on, p_how: how, p_wording: wording }));

/** For a text to confirm that could not be sent. While it is still tried, this changes nothing. */
export const confirmAgain = (id: string): Promise<void> => done(supabase.rpc('confirm_again', { p_id: id }));

/** Every text that still waits goes with it. */
export const endAgreement = (id: string): Promise<void> => done(supabase.rpc('end_text_agreement', { p_id: id }));
