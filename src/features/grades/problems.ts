// Why a grade was not saved or deleted, and what to do about it.

import { notDone as lessonNotDone } from '@/features/recitations/problems';

/** An admin has taken the student out of the school class. */
export class NotTaken extends Error {}

/** The last number was emptied, here or by someone else. */
export class NothingLeft extends Error {}

export function notDone(error: Error, what: 'saved' | 'deleted'): string {
  if (error instanceof NotTaken) return 'Not saved. The student does not take this school class any more. An admin can change that.';
  if (error instanceof NothingLeft) return 'Not saved. At least one number has to be left. To take the grade away, delete it.';
  return lessonNotDone(error, what);
}
