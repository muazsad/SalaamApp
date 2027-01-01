// Why a report or a decision was not saved, and what to do about it.

/** The other parent was first, or this one on another phone. */
export class AlreadyReported extends Error {}

/** An admin has decided meanwhile. */
export class AlreadyDecided extends Error {}

/** A parent took the report back meanwhile. */
export class TakenBack extends Error {}

/** The child is not linked to this login any more, or this person is no admin any more. */
export class NotAllowed extends Error {}

/** A day that has gone by, or is too far away. */
export class WrongDay extends Error {}

export function notDone(error: Error, what: 'sent' | 'taken back' | 'saved'): string {
  if (error instanceof AlreadyReported) return 'Not sent. An absence is already reported for one of these days.';
  if (error instanceof AlreadyDecided) {
    return what === 'saved' ? 'Not saved. Another admin has just decided about this. Close this and look again.' : `Not ${what}. The school has decided already. Please ask the school.`;
  }
  if (error instanceof TakenBack) return 'Not saved. The parent has taken this report back.';
  if (error instanceof WrongDay) return 'Not sent. Choose today or one of the next 60 days.';
  if (error instanceof NotAllowed) return `Not ${what}. Your login may not do this any more. Please ask the school.`;
  return `Not ${what}. Check the connection and try again.`;
}
