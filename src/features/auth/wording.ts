import { Refused } from '@/lib/supabase';

import { SignInError } from './rules';

/** Section 4 of the spec. The same words for every email, so nobody can find out who has an account. */
export const CODE_ANSWER = 'If this email is registered with the school, a code is on its way';

export const NOT_AN_EMAIL = 'Enter an email address, such as name@example.com.';
export const NOT_A_CODE = 'Enter the 6 digits from the email.';
export const WRONG_CODE = 'This code did not work. Check the digits, or send a new code.';
export const WRONG_PASSWORD = 'This email and password do not match.';

const TOO_MANY_TRIES = 'Too many tries. Wait five minutes, then try again.';

const problemOf = (error: Error) => (error instanceof SignInError ? error.problem : 'unreachable');

export function codeNotSent(error: Error): string {
  return problemOf(error) === 'too_many_tries'
    ? TOO_MANY_TRIES
    : 'The code was not sent. Check the connection and try again.';
}

export function notSignedIn(error: Error, refused: string): string {
  const problem = problemOf(error);
  if (problem === 'refused') return refused;
  if (problem === 'too_many_tries') return TOO_MANY_TRIES;
  return 'Not signed in. Check the connection and try again.';
}

export function notDeleted(error: Error): string {
  return error instanceof Refused && error.problem === 'last_admin'
    ? 'You are the only admin, and the school needs one. Make someone else an admin first: Manage, People, and then their teaching.'
    : 'Your account was not deleted. Check the connection and try again.';
}
