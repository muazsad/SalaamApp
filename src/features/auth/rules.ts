import { z } from 'zod';

/** The person who is signed in. */
export type Me = {
  fullName: string;
  email: string | null;
  /** What parents see, such as "Ustadh Kareem". Null for someone who is not active staff. */
  staffName: string | null;
  /** An admin is a member of staff who also gets Manage. */
  isAdmin: boolean;
  isParent: boolean;
};

export type View = 'staff' | 'parent';

/** The views a person may open. Staff comes first, so it is where a teacher who is a parent lands. */
export function viewsFor(me: Me): View[] {
  const views: View[] = [];
  if (me.staffName !== null) views.push('staff');
  if (me.isParent) views.push('parent');
  return views;
}

/** Where the app opens: the view used last, if the person may still open it. Null means nowhere. */
export function homeView(views: View[], usedLast: string | null): View | null {
  return views.find((view) => view === usedLast) ?? views[0] ?? null;
}

/** The view that "Switch view" goes to, or null for someone who has only one. */
export function otherView(views: View[], current: View | null): View | null {
  return views.length > 1 ? (views.find((view) => view !== current) ?? null) : null;
}

// What people type ------------------------------------------------------------

export const emailInput = z.string().trim().toLowerCase().pipe(z.email());
export const codeInput = z.string().regex(/^[0-9]{6}$/);

/** Keeps the digits of what was typed or pasted, so "123 456" works. */
export const digitsOfCode = (text: string) => text.replace(/[^0-9]/g, '').slice(0, 6);

// What went wrong -------------------------------------------------------------

export type Problem = 'refused' | 'too_many_tries' | 'unreachable';

export class SignInError extends Error {
  constructor(readonly problem: Problem) {
    super(problem);
  }
}

/** The server ended the session, for example because an admin corrected the email. The person has to sign in again. */
export class SessionEnded extends Error {}

type ServerError = { status?: number; code?: string };

/** Why a code or a password did not sign the person in. */
export function signInProblem({ status, code }: ServerError): Problem {
  if (status === 429 || code === 'over_request_rate_limit') return 'too_many_tries';
  if (status === undefined || status === 0 || status >= 500) return 'unreachable';
  return 'refused';
}

/**
 * What may be said after asking for a code. Null means the usual answer.
 *
 * The server refuses an unknown email. For a known one it can say that a code was sent a moment ago,
 * or that the email could not be sent. Showing any of these would tell a stranger who has an
 * account, so they all get the usual answer. Only two things happen to every email alike and may be
 * shown: no connection, and too many requests from the same place.
 */
export function sendCodeProblem({ status, code }: ServerError): Problem | null {
  if (status === 0) return 'unreachable';
  if (code === 'over_request_rate_limit') return 'too_many_tries';
  return null;
}
