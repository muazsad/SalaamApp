// Who gets messages, what a tap on one opens, and how the alert about an absence went.
import type { Href } from 'expo-router';
import { z } from 'zod';

import type { Me } from '@/features/auth/rules';
import type { AbsenceAlert } from '@/features/recitations/types';
import { now } from '@/lib/clock';
import { schoolClock, type Day } from '@/lib/dates';

import { alertState, type QueuedAlert } from '../../../supabase/functions/_shared/messages';

/** Parents hear about their children, and admins about absences. A teacher who is neither gets nothing. */
export const getsMessages = ({ isParent, isAdmin }: Me): boolean => isParent || isAdmin;

/** Why the app wants to send messages, in one sentence. */
export const whyMessages = ({ isParent }: Me): string =>
  isParent
    ? "The app can tell you when your child is absent, what the school decides about an absence you report and when there is an announcement, and send you each day's record."
    : 'The app can tell you when a parent reports an absence, and when a student is marked absent, so that a mistake is corrected before parents hear of it.';

// Opening the right place ---------------------------------------------------------

const day = z.iso.date();
const Opened = z.discriminatedUnion('open', [
  z.object({ open: z.literal('day'), message: z.number(), child: z.uuid(), day }),
  z.object({ open: z.literal('attendance'), message: z.number() }),
  z.object({ open: z.literal('reports'), message: z.number() }),
  z.object({ open: z.literal('announcements'), message: z.number() }),
]);

/** A new announcement is on top of the daily record. */
const PLACES = { attendance: '/staff/students', reports: '/staff/summary', announcements: '/parent/record' } as const;

/** Where a tap on a message leads, or null when the message says nothing that we know. */
export function placeFor(data: unknown): Href | null {
  const opened = Opened.safeParse(data);
  if (!opened.success) return null;
  const { message, ...rest } = opened.data;
  if (rest.open === 'day') return { pathname: '/parent/record', params: { child: rest.child, day: rest.day, message } };
  return { pathname: PLACES[rest.open], params: { message } };
}

export type OpenedDay = { child: string; day: Day };
const DayInAddress = z.object({ child: z.uuid(), day });

/** The child and the day in the address of the daily record, when it was opened from a message. */
export const dayInAddress = (params: unknown): OpenedDay | null => DayInAddress.safeParse(params).data ?? null;

// The alert about an absence --------------------------------------------------------

/** "9:05", by the school's clock */
function timeText(moment: string, timeZone: string): string {
  const [hours, minutes] = schoolClock(timeZone, new Date(moment)).split(':');
  return `${Number(hours) % 12 || 12}:${minutes}`;
}

export function absenceAlert(alerts: readonly QueuedAlert[], timeZone: string, reporters: readonly (string | null)[] = [], at: Date = now()): AbsenceAlert {
  const result = alertState(alerts, at, reporters);
  return result.state === 'waiting' ? { state: 'waiting', at: timeText(result.until, timeZone) } : result;
}
