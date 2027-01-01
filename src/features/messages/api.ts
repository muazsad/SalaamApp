// Tells the server which phones a person has. The rules in the database let nobody touch someone else's.
import { hasDatabase, isLocalDatabase, supabase } from '@/lib/supabase';

import { type Phone, phoneFor, surroundings } from './phone';

/** Null when this app cannot get messages. */
export const getPhone = (): Phone | null => (hasDatabase ? phoneFor({ ...surroundings, isLocalDatabase }) : null);

/** The phone now belongs to whoever is signed in, also when it was someone else's before. */
export async function savePhone(address: string): Promise<void> {
  const { error } = await supabase.rpc('register_push_token', { p_token: address });
  if (error) throw error;
}

const MOST_MS = 3000; // nobody should wait long to sign out

/** Only if it is still this person's. With a function, because the address of a request ends up in the server's log. */
export async function deletePhone(address: string): Promise<void> {
  const tooLong = new AbortController(); // AbortSignal.timeout is not on every phone
  const timer = setTimeout(() => tooLong.abort(), MOST_MS);
  const { error } = await supabase.rpc('remove_push_token', { p_token: address }).abortSignal(tooLong.signal);
  clearTimeout(timer);
  if (error) throw error;
}
