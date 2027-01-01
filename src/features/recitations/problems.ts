// Why a change to a lesson did not get through, and what to do about it.

/** The database refused it: the student changed class or was deleted, or this teacher has another class now. */
export class NotYourStudent extends Error {}

/** The connection is to blame, unless the database answered that this person may not do it. Then trying again is of no use. */
export const notDone = (error: Error, what: 'saved' | 'deleted'): string =>
  error instanceof NotYourStudent
    ? `Not ${what}. This student is not in one of your classes any more. An admin can change that.`
    : `Not ${what}. Check the connection and try again.`;
