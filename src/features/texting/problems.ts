// Why an agreement was not saved, and what to do about it.

/** The number has changed, or somebody else has just recorded an agreement. */
export class ChangedMeanwhile extends Error {}

/** The parent replied STOP after the day on the form. */
export class StoppedSince extends Error {}

/** This person is no admin any more. */
export class NotAdmin extends Error {}

/** The login is gone. */
export class NotThere extends Error {}

/** Something on the form that cannot be. */
export class NotValid extends Error {}

export function notDone(error: Error): string {
  if (error instanceof ChangedMeanwhile) return 'Not saved. Someone else has just changed this. Press Cancel and look again.';
  if (error instanceof StoppedSince) return 'Not saved. This number replied STOP after that day. It needs a form that was signed later.';
  if (error instanceof NotAdmin) return 'Only an admin can do this, and you are not one any more.';
  if (error instanceof NotThere) return 'Not saved. This login is not there any more.';
  if (error instanceof NotValid) return 'Not saved. Check what you entered.';
  return 'Not saved. Check the connection and try again.';
}
