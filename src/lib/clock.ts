// What time it is, by the server's clock. The phone's own clock can be wrong, and a day that is wrong
// would put the attendance on the wrong day, so that nobody hears of an absence.

let heard: { server: number; clock: number; running: number } | null = null; // all in milliseconds
const listeners = new Set<() => void>();

/**
 * The time now. Until the server has said what time it is, this is what the phone says.
 *
 * After that it is the server's time plus what has passed since, and the phone has two ways to tell. Its
 * clock can be set back while the app is open, when the phone corrects itself. The time the app has been
 * running cannot, but it may stand still while the phone sleeps. Both can only fall short, so the longer
 * of the two counts. A clock that is set forward runs ahead until the server is asked again, within a
 * minute, and the server refuses a day that has not come yet.
 */
export function now(): Date {
  if (heard === null) return new Date();
  return new Date(heard.server + Math.max(Date.now() - heard.clock, performance.now() - heard.running));
}

/** Takes over the server's time. It was somewhere between asking and hearing the answer, which took `wait`. */
export function setClock(serverTime: string, wait: number): void {
  heard = { server: Date.parse(serverTime) + wait / 2, clock: Date.now(), running: performance.now() };
  listeners.forEach((hear) => hear());
}

/** Tells when the server's time is taken over. Gives back how to stop. */
export function onClockChange(hear: () => void): () => void {
  listeners.add(hear);
  return () => void listeners.delete(hear);
}
