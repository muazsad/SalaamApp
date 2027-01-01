// The rules of messages, from section 5 of docs/SPEC.md. The app and the Edge Functions both load
// this file, so it imports nothing.

export type MessageKind = 'daily_record' | 'absence_review' | 'absence' | 'absence_correction';

/** Lets a teacher who is still typing at the message time finish first. */
export const QUIET_MINUTES = 15;

type Settings = { school_days: readonly number[]; daily_message_at: string };

/**
 * Whether the day's record may go out now. The weekday (1 for Monday) and the clock ("17:00") are the
 * school's own. On the day the clocks go forward, a message time that the clock jumps over counts as
 * reached right after the jump.
 */
export const isDailyRecordDue = ({ school_days, daily_message_at }: Settings, weekday: number, clock: string): boolean =>
  school_days.includes(weekday) && clock >= daily_message_at.slice(0, 5);

/** Whether nothing in these records has changed for 15 minutes. */
export const isQuiet = (records: readonly { updated_at: string }[], now: Date): boolean =>
  records.every(({ updated_at }) => Date.parse(updated_at) <= now.getTime() - QUIET_MINUTES * 60_000);

/** An absence is only news on the day itself. "Yusuf is absent today" is not true the day after. */
export const isTooLate = ({ kind, day }: { kind: MessageKind; day: string }, today: string): boolean =>
  kind !== 'daily_record' && day !== today;

/** One notice for an admin, however many students are absent. */
export function reviewNotice(students: readonly string[]): { title: string; body: string } {
  const names = [...students].sort((a, b) => a.localeCompare(b));
  if (names.length === 1) {
    return { title: `${names[0]} is marked absent`, body: 'If this is wrong, please correct it before parents are told.' };
  }
  return {
    title: `${names.length} students are marked absent`,
    body: `${names.slice(0, -1).join(', ')} and ${names.at(-1)}. If one is wrong, please correct it before parents are told.`,
  };
}

/** Travels with a message, and says what a tap on it opens. It holds no names. */
export type MessageData = { message: number } & ({ open: 'day'; child: string; day: string } | { open: 'attendance' });

// How the alert to parents went -------------------------------------------------

/** What the queue says about one parent's alert. The names are the columns of `messages`. */
export type QueuedAlert = { profile_id: string; send_after: string; sent_at: string | null; attempts: number; last_error: string | null; after_correction: boolean };

export type AlertState = { state: 'waiting'; until: string } | { state: 'told' | 'reported' | 'not_reached' | 'nobody' };

/** In `last_error`: the parent has no phone with the app, so trying again will not help by itself. */
export const NO_PHONE = 'no_phone';
/** In `last_error`: Expo took the message, but none of the parent's phones got it. */
export const NOT_DELIVERED = 'not_delivered';

const MOST_TRIES = 5; // as in claim_due_messages
const LATE_MINUTES = 5; // the sender runs every minute, so after this long it is not running at all

/**
 * What staff see on an absent student's row, from the alerts of all the parents. One parent who was
 * told is enough, and so is one who reported the absence (`reporters`), whose alert is not sent. When in doubt it says "not reached", because then somebody calls.
 */
export function alertState(alerts: readonly QueuedAlert[], now: Date, reporters: readonly (string | null)[] = []): AlertState {
  if (alerts.length === 0) return { state: 'nobody' };
  if (alerts.some(({ sent_at, last_error }) => sent_at !== null && last_error === null)) return { state: 'told' };
  if (alerts.some(({ profile_id, after_correction }) => !after_correction && reporters.includes(profile_id))) return { state: 'reported' };
  const waiting = alerts
    .filter(({ sent_at, attempts, last_error }) => sent_at === null && last_error !== NO_PHONE && attempts < MOST_TRIES)
    .map(({ send_after }) => send_after)
    .filter((until) => Date.parse(until) > now.getTime() - LATE_MINUTES * 60_000) // never for "infinity"
    .sort((a, b) => Date.parse(a) - Date.parse(b));
  return waiting.length > 0 ? { state: 'waiting', until: waiting[0] } : { state: 'not_reached' };
}
