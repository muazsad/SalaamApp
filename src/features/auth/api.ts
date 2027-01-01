import { isAuthRefreshDiscardedError, isAuthRetryableFetchError } from '@supabase/supabase-js';

import { setClock } from '@/lib/clock';
import { callFunction, hasDatabase, supabase } from '@/lib/supabase';

import { type Me, sendCodeProblem, SessionEnded, SignInError, signInProblem } from './rules';

export const isConnectedToDatabase = () => hasDatabase;

/** Asks for a code. It gives the same answer whether or not the email has an account. */
export async function sendCode(email: string): Promise<void> {
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
  const problem = error && sendCodeProblem(error);
  if (problem) throw new SignInError(problem);
}

export async function signInWithCode(input: { email: string; code: string }): Promise<void> {
  const { error } = await supabase.auth.verifyOtp({ email: input.email, token: input.code, type: 'email' });
  if (error) throw new SignInError(signInProblem(error));
}

/** For the app stores' reviewers, who cannot read the school's email. */
export async function signInWithPassword(input: { email: string; password: string }): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword(input);
  if (error) throw new SignInError(signInProblem(error));
}

/**
 * Signs out on this phone only. The person's other phones stay signed in. This is over as soon as the phone has
 * forgotten the session, and then the next person can sign in. The server hears of it after that, which can take long
 * on a bad connection. An error only means that it did not hear, and there is nothing to do about that.
 */
export async function signOut(): Promise<void> {
  let stop = () => {};
  const forgotten = new Promise<void>((resolve) => {
    const { data } = supabase.auth.onAuthStateChange((event) => event === 'SIGNED_OUT' && resolve());
    stop = () => data.subscription.unsubscribe();
  });
  await Promise.race([forgotten, supabase.auth.signOut({ scope: 'local' }).catch(() => {})]);
  stop();
}

/** Deletes the login and the personal details of the person who is signed in. The students' records stay. */
export async function deleteMyAccount(): Promise<void> {
  await callFunction('delete-my-account');
}

/** Who is signed in on this phone, or null. Fails if the session is too old and cannot be renewed now. */
export async function getUserId(): Promise<string | null> {
  const { data, error } = await supabase.auth.getSession();
  if (error && isAuthRetryableFetchError(error)) throw error;
  // Any other error means that the server ended the session, so the person has to sign in again.
  return data.session?.user.id ?? null;
}

/** Calls back whenever someone signs in or out. Returns a function that stops it. */
export function onUserChange(callback: (userId: string | null) => void): () => void {
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    // The first event says "nobody" when there is no connection to renew an old session. getUserId
    // tells those two apart.
    if (event !== 'INITIAL_SESSION') callback(session?.user.id ?? null);
  });
  return () => data.subscription.unsubscribe();
}

/** Sets the app's clock by the server's. Without an answer, the app goes on with the time it has. */
async function askTheTime(): Promise<void> {
  const asked = performance.now();
  const { data } = await supabase.rpc('server_time');
  if (data) setClock(data, performance.now() - asked);
}

const askMe = (userId: string) =>
  supabase
    .from('profiles')
    .select('full_name, email, staff(display_name, is_admin, is_active), guardians(student_id)')
    .eq('id', userId)
    .maybeSingle();

/**
 * Null when the school has removed the person. The app asks this first, and again every minute, so the
 * time comes along with it.
 */
export async function getMe(userId: string): Promise<Me | null> {
  let [{ data, error, status }] = await Promise.all([askMe(userId), askTheTime()]);
  // A phone whose clock is behind does not notice that its session ran out, and never renews it. When
  // it cannot be renewed, the server has ended it. "Discarded" is not that: someone signed in or out meanwhile, or
  // another tab renewed it first.
  if (status === 401) {
    const renewed = await supabase.auth.refreshSession();
    const hasEnded = renewed.error && !isAuthRetryableFetchError(renewed.error) && !isAuthRefreshDiscardedError(renewed.error);
    if (hasEnded) throw new SessionEnded();
    if (renewed.data.session) [{ data, error, status }] = await Promise.all([askMe(userId), askTheTime()]);
  }
  if (error) throw error;
  if (!data) return null;
  return {
    fullName: data.full_name,
    email: data.email,
    staffName: data.staff?.is_active ? data.staff.display_name : null,
    isAdmin: data.staff !== null && data.staff.is_active && data.staff.is_admin,
    isParent: data.guardians.length > 0,
  };
}
