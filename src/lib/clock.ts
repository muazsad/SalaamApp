// What time it is, by the server's clock. The phone's own clock can be wrong, and a day that is wrong
// would put the attendance on the wrong day, so that nobody hears of an absence.

let ahead = 0; // how many milliseconds the server's clock is ahead of the phone's

/** The time now. Until the server has said what time it is, this is what the phone says. */
export const now = (): Date => new Date(Date.now() + ahead);

/** Takes over the server's time. It was somewhere between asking and hearing the answer. */
export function setClock(serverTime: string, asked: number, answered: number): void {
  ahead = Date.parse(serverTime) - (asked + answered) / 2;
}
