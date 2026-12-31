/**
 * A new id for a row, made on the phone. Adding something with the same id again changes nothing, so
 * Retry after a lost connection never adds a student twice. It is not a secret, so it does not need
 * the random numbers that a password would.
 */
export const newId = (): string =>
  'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
