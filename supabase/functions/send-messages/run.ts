// One run of the sender, from section 5 of docs/SPEC.md: queue the day's records, send what is due,
// and clean up. The clock and the push service are handed in, so that a test can move the one and
// stand in for the other.
import type { SupabaseContext } from '@supabase/server';

import type { Database, Tables } from '../../../src/types/database.ts';
import { dayText, schoolClock, schoolToday, weekday } from '../_shared/dates.ts';
import { describeDay } from '../_shared/describe.ts';
import { announcementNotice, dayOfDecision, isDailyRecordDue, isQuiet, isTooLate, type MessageData, NO_PHONE, NOT_DELIVERED, reportNotice, reviewNotice } from '../_shared/messages.ts';
import { SURAH_NAMES } from '../_shared/surah-names.ts';
import { GONE, isPhone, MOST_IN_ONE_REQUEST, type PushMessage, type PushService } from './push.ts';

type Server = SupabaseContext<Database>['supabaseAdmin'];
type Message = Tables<'messages'>;
export type Run = { server: Server; push: PushService; now: Date };

const MINUTE = 60_000;
const RECEIPT_AFTER = 15 * MINUTE;
const RECEIPT_UNTIL = 24 * 60 * MINUTE; // Expo forgets them after a day

/**
 * Each step stands alone: when the day's records cannot be queued, an absence alert still goes out.
 * The answer holds numbers and error codes only, never a name.
 */
export async function runSender(run: Run): Promise<{ done: Record<string, number>; failed: string[] }> {
  const done: Record<string, number> = {};
  const failed: string[] = [];
  for (const [name, step] of Object.entries({ queued: queueDailyRecords, sent: sendDue, settled: cleanUp })) {
    try {
      done[name] = await step(run);
    } catch (error) {
      failed.push(name);
      console.error(`send-messages: ${name}:`, codeOf(error)); // never the message, which can hold a name
    }
  }
  // The database clears old messages by itself, every hour. Nobody would notice if that stopped, so it is looked at here.
  const late = await run.server.rpc('clean_up_is_late');
  if (late.error || late.data) {
    failed.push('clean_up');
    console.error('send-messages: clean_up:', late.error ? codeOf(late.error) : 'late');
  }
  return { done, failed };
}

// 1. Queue the day's records -----------------------------------------------------

const LESSON = 'kind, slot, juz, start_surah, start_ayah, end_surah, end_ayah, ends_partway, page_from, page_to, quarters, result, note, recorded_by, updated_at';

/** One message for each child and parent. Mistake counts are never read here, so they cannot be sent. */
export async function queueDailyRecords({ server, now }: Run): Promise<number> {
  const settings = must(await server.from('school_settings').select('time_zone, school_days, daily_message_at').maybeSingle());
  if (!settings) return 0; // the school has not been set up yet
  const today = schoolToday(settings.time_zone, now);
  if (!isDailyRecordDue(settings, weekday(today), schoolClock(settings.time_zone, now))) return 0;

  const [lessons, parents, staff, queued] = await Promise.all([
    all((from, to) => server.from('recitations').select(`student_id, student:students(full_name), ${LESSON}`).eq('day', today).order('id').range(from, to)),
    all((from, to) => server.from('guardians').select('profile_id, student_id').order('student_id').order('profile_id').range(from, to)),
    all((from, to) => server.from('staff').select('profile_id, display_name').order('profile_id').range(from, to)),
    all((from, to) => server.from('messages').select('profile_id, student_id').eq('kind', 'daily_record').eq('day', today).order('id').range(from, to)),
  ]);
  const names = new Map(staff.map(({ profile_id, display_name }) => [profile_id, display_name]));
  const done = new Set(queued.map(link));

  const messages = [...groupBy(lessons, ({ student_id }) => student_id)].flatMap(([student_id, ofStudent]) => {
    const waiting = parents.filter((parent) => parent.student_id === student_id && !done.has(link(parent)));
    if (waiting.length === 0 || !isQuiet(ofStudent, now)) return [];
    const title = `${ofStudent[0].student.full_name}, ${dayText(today)}`;
    const body = describeDay(
      ofStudent.map((lesson) => ({ ...lesson, teacher: (lesson.recorded_by !== null && names.get(lesson.recorded_by)) || null })),
      SURAH_NAMES,
    );
    return waiting.map(({ profile_id }) => ({ profile_id, student_id, day: today, kind: 'daily_record' as const, title, body }));
  });
  if (messages.length === 0) return 0;
  // Another run may have queued the same ones meanwhile. The unique rule on the table settles that.
  const added = await server
    .from('messages')
    .upsert(messages, { onConflict: 'profile_id,student_id,day,kind', ignoreDuplicates: true })
    .select('id');
  return must(added)?.length ?? 0;
}

// 2. Send what is due -------------------------------------------------------------

/** What one person gets at once. For an admin, that is every absence that was marked, in one, and every one that was reported, in another. For a parent, every new announcement is in one. */
type Notice = { profile_id: string; ids: number[]; urgent: boolean; title: string; body: string; data: MessageData };

export async function sendDue(run: Run): Promise<number> {
  const { server, push, now } = run;
  const claimed = await claimAll(server);
  if (claimed.length === 0) return 0;

  const settings = must(await server.from('school_settings').select('time_zone').maybeSingle());
  if (!settings) return 0; // cannot be: without a school there is no student to write about
  const [parents, admins, phones, students] = await Promise.all([
    all((from, to) => server.from('guardians').select('profile_id, student_id').order('student_id').order('profile_id').range(from, to)),
    all((from, to) => server.from('staff').select('profile_id').eq('is_admin', true).eq('is_active', true).order('profile_id').range(from, to)),
    all((from, to) => server.from('push_tokens').select('id, token, profile_id').order('id').range(from, to)),
    all((from, to) => server.from('students').select('id, full_name').order('id').range(from, to)),
  ]);

  // Someone may have stopped being an admin, or this child's parent, since the message was queued.
  const isParent = new Set(parents.map(link));
  const isAdmin = new Set(admins.map(({ profile_id }) => profile_id));
  const today = schoolToday(settings.time_zone, now);
  const [late, inTime] = split(claimed, (message) => isTooLate(message, today));
  const toSend = await announcementsToSend(server, claimed);
  const [theirs, notTheirs] = split(inTime, (message) =>
    isForAdmins(message) ? isAdmin.has(message.profile_id) : message.student_id === null ? toSend.has(message.id) : isParent.has(link(message)),
  );
  await neverSend(server, late, 'too_late');
  await neverSend(server, notTheirs, 'not_theirs');

  const phonesOf = groupBy(phones.filter(({ token }) => isPhone(token)), ({ profile_id }) => profile_id);
  const names = new Map(students.map(({ id, full_name }) => [id, full_name]));
  const notices = toNotices(theirs, names, today, await lastDays(server, theirs)).sort((a, b) => Number(b.urgent) - Number(a.urgent));
  const pushes = notices.flatMap((notice) =>
    (phonesOf.get(notice.profile_id) ?? []).map(({ id, token }) => ({
      notice,
      phone: { id, profile_id: notice.profile_id },
      message: { to: token, title: notice.title, body: notice.body, data: notice.data } satisfies PushMessage,
    })),
  );

  const reached = new Set<Notice>();
  const problems = new Map<Notice, string>(notices.map((notice) => [notice, NO_PHONE]));
  for (let n = 0; n < pushes.length; n += MOST_IN_ONE_REQUEST) {
    const batch = await stillTheirs(server, pushes.slice(n, n + MOST_IN_ONE_REQUEST));
    const outcomes = (await push.send(batch.map(({ message }) => message))).map((outcome, i) => ({ ...batch[i], outcome }));
    const accepted = outcomes.flatMap(({ notice, phone, outcome }) => (outcome.status === 'accepted' ? [{ notice, phone_id: phone.id, id: outcome.ticket }] : []));
    // One phone is enough. This comes straight after sending: until it is saved, a crash means that
    // the message is sent a second time.
    for (const { notice } of accepted) reached.add(notice);
    await markSent(server, [...new Set(accepted.map(({ notice }) => notice))].flatMap(({ ids }) => ids));
    await saveTickets(server, accepted.map(({ notice, phone_id, id }) => ({ id, phone_id, profile_id: notice.profile_id, message_id: notice.ids[0] })));
    for (const { notice, phone, outcome } of outcomes) {
      if (outcome.status === 'gone') await forgetPhone(server, phone.id, now);
      if (outcome.status === 'failed') problems.set(notice, outcome.why);
    }
  }

  const unsent = groupBy(notices.filter((notice) => !reached.has(notice)), (notice) => problems.get(notice) ?? NO_PHONE);
  for (const [why, ofWhy] of unsent) {
    const ids = ofWhy.flatMap((notice) => notice.ids);
    if (why !== NO_PHONE) console.error(`send-messages: not sent: ${why}: ${ids.length}`);
    await inParts(ids, async (part) => must(await server.from('messages').update({ last_error: why }).in('id', part).gt('attempts', 0).is('sent_at', null)));
  }
  await handOver(server, [...unsent.values()].flat().flatMap(({ ids }) => ids));
  return [...reached].reduce((sum, { ids }) => sum + ids.length, 0);
}

const CLAIM = 500; // the API gives at most 1000 rows at once

/**
 * What did not get through goes to a parent who agreed to texts as a text (section 23 of docs/SPEC.md). The database
 * decides which of these do, and that is none while texting is switched off. It has to be this run that hands them over:
 * it has just given up on them, so no other one is sending them.
 */
const handOver = (server: Server, ids: readonly number[]) => inParts(ids, async (p_ids) => must(await server.rpc('hand_over_to_texts', { p_ids })));

/** Everything that is due, so that one admin's notices are never split over two. */
async function claimAll(server: Server): Promise<Message[]> {
  const claimed: Message[] = [];
  for (;;) {
    const some = must(await server.rpc('claim_due_messages', { p_limit: CLAIM })) ?? [];
    claimed.push(...some);
    if (some.length < CLAIM) return claimed;
  }
}

/**
 * A run can take most of a minute. Someone may have signed out or deleted their account since it began, or someone else
 * may have signed in on the phone. So the list of phones is looked at again right before each request.
 */
async function stillTheirs<T extends { phone: { id: string; profile_id: string } }>(server: Server, batch: readonly T[]): Promise<T[]> {
  const phones = must(await server.from('push_tokens').select('id, profile_id').in('id', batch.map(({ phone }) => phone.id))) ?? [];
  const owners = new Map(phones.map(({ id, profile_id }) => [id, profile_id]));
  return batch.filter(({ phone }) => owners.get(phone.id) === phone.profile_id);
}

const isForAdmins = ({ kind }: Message) => kind === 'absence_review' || kind === 'absence_report';

/**
 * Which messages about an announcement should still go out. The database knows who can read one, and who has. Someone may
 * have read it, moved to another class or been unlinked since the message was queued, and the announcement may be gone.
 */
async function announcementsToSend(server: Server, messages: readonly Message[]): Promise<Set<number>> {
  const found = new Set<number>();
  await inParts(messages.filter(({ kind }) => kind === 'announcement').map(({ id }) => id), async (ids) => {
    for (const id of must(await server.rpc('announcements_to_send', { p_ids: ids })) ?? []) found.add(id);
  });
  return found;
}

/** The last day of each report that a message to a parent is about. Nothing else of a report is read here, above all not the reason. */
async function lastDays(server: Server, messages: readonly Message[]): Promise<Map<string, string>> {
  const found = new Map<string, string>();
  const reports = messages.flatMap(({ kind, report_id }) => (kind === 'absence_decision' && report_id !== null ? [report_id] : []));
  await inParts(reports, async (ids) => {
    for (const { id, last_day } of must(await server.from('absence_reports').select('id, last_day').in('id', ids)) ?? []) found.set(id, last_day);
  });
  return found;
}

function toNotices(messages: readonly Message[], names: ReadonlyMap<string, string>, today: string, lastDay: ReadonlyMap<string, string>): Notice[] {
  const inOne = (kind: Message['kind'], words: typeof reviewNotice, open: 'attendance' | 'reports' | 'announcements'): Notice[] =>
    [...groupBy(messages.filter((message) => message.kind === kind), ({ profile_id }) => profile_id)].map(([profile_id, ofPerson]) => ({
      profile_id,
      ids: ofPerson.map(({ id }) => id),
      urgent: kind !== 'announcement',
      ...words(ofPerson.map(({ student_id }) => names.get(student_id ?? '') ?? '')),
      data: { message: ofPerson[0].id, open },
    }));
  return [
    ...inOne('absence_review', reviewNotice, 'attendance'),
    ...inOne('absence_report', reportNotice, 'reports'),
    ...inOne('announcement', (each) => announcementNotice(each.length), 'announcements'),
    ...messages.flatMap((message): Notice[] => {
      const { id, profile_id, student_id, day, report_id, kind, title, body } = message;
      if (student_id === null || isForAdmins(message)) return [];
      const data = { message: id, open: 'day' as const, child: student_id, day: day ?? dayOfDecision(lastDay.get(report_id ?? '') ?? today, today) };
      return [{ profile_id, ids: [id], urgent: kind !== 'daily_record', title, body, data }];
    }),
  ];
}

/**
 * Also when send_after was changed meanwhile, as the spec asks: the alert did go out. attempts is 0
 * only when the student was marked absent once more since, and that alert still has to go.
 */
async function markSent(server: Server, ids: readonly number[]): Promise<void> {
  await inParts(ids, async (part) => {
    const mark = () => server.from('messages').update({ sent_at: new Date().toISOString(), last_error: null }).in('id', part).gt('attempts', 0);
    const { error } = await mark();
    if (error) must(await mark()); // once more, because otherwise all of these are sent again
  });
}

type Ticket = { id: string; phone_id: string; profile_id: string; message_id: number };

/**
 * A message can be gone by now, because a parent took the report back, an admin was first or an announcement was deleted,
 * and so can the person, because they deleted their account. The database then refuses
 * all the tickets of the request, and nobody would hear that one of the others was not delivered. So they are saved one
 * by one. Nothing is thrown, because the messages did go out.
 */
async function saveTickets(server: Server, tickets: readonly Ticket[]): Promise<void> {
  if (tickets.length === 0) return;
  const save = (some: Ticket[]) => server.from('push_tickets').upsert(some, { ignoreDuplicates: true });
  const { error } = await save([...tickets]);
  if (!error) return;
  const errors = codeOf(error) === IS_GONE ? (await Promise.all(tickets.map((ticket) => save([ticket])))).map((answer) => answer.error) : [error];
  for (const one of errors) if (one && codeOf(one) !== IS_GONE) console.error('send-messages: tickets:', codeOf(one));
}
const IS_GONE = '23503'; // foreign_key_violation

/** As in markSent, attempts is 0 when the message was made new again since. Then it is not this one's to put aside. */
const neverSend = (server: Server, messages: readonly Message[], why: string) =>
  inParts(messages.map(({ id }) => id), async (ids) => must(await server.from('messages').update({ send_after: 'infinity', last_error: why }).in('id', ids).gt('attempts', 0)));

// 3. Clean up -----------------------------------------------------------------------

/** Asks what became of the messages Expo took, forgets phones without the app, and drops the tickets. */
export async function cleanUp({ server, push, now }: Run): Promise<number> {
  const tickets = await all((from, to) => server.from('push_tickets').select('id, phone_id, message_id, created_at').order('created_at').order('id').range(from, to));
  const age = ({ created_at }: { created_at: string }) => now.getTime() - Date.parse(created_at);
  const ripe = tickets.filter((ticket) => age(ticket) >= RECEIPT_AFTER);
  if (ripe.length === 0) return 0;
  const receipts = await push.receipts(ripe.map(({ id }) => id));

  for (const { id, phone_id, created_at } of ripe) {
    if (receipts.get(id) === GONE) await forgetPhone(server, phone_id, new Date(created_at));
  }

  // The phones of one message are looked at together: one that got it is enough. So its tickets stay
  // until the last one has its answer, or is too old to get any.
  const settled: string[] = [];
  const lost: number[] = [];
  for (const ofMessage of groupBy(tickets, ({ id, message_id }) => message_id ?? id).values()) {
    if (!ofMessage.every((ticket) => receipts.has(ticket.id) || age(ticket) >= RECEIPT_UNTIL)) continue;
    settled.push(...ofMessage.map(({ id }) => id));
    const errors = ofMessage.map(({ id }) => receipts.get(id));
    const { message_id } = ofMessage[0];
    if (message_id !== null && errors.every((error) => typeof error === 'string')) lost.push(message_id);
    for (const error of errors) if (typeof error === 'string' && error !== GONE) console.error(`send-messages: not delivered: ${error}`);
  }
  await inParts(lost, async (ids) => must(await server.from('messages').update({ last_error: NOT_DELIVERED }).in('id', ids).not('sent_at', 'is', null)));
  await handOver(server, lost); // before the tickets go, so that it is tried again if it fails
  await inParts(settled, async (ids) => must(await server.from('push_tickets').delete().in('id', ids)));
  return settled.length;
}

/**
 * Unless the app has registered the same phone again since: then it is back. The phone is named by its number and never
 * by its address, because the server writes what is in the address of a request in its log.
 */
async function forgetPhone(server: Server, id: string, since: Date): Promise<void> {
  must(await server.from('push_tokens').delete().eq('id', id).lte('updated_at', since.toISOString()));
}

// Small helpers ----------------------------------------------------------------------

type Answer<T> = { data: T; error: unknown };

/** Goes on only when the database did what was asked. */
function must<T>({ data, error }: Answer<T>): T {
  if (error) throw error;
  return data;
}

const ROWS_AT_ONCE = 1000; // what the API gives at most, without a word about the rest

async function all<T>(ask: (from: number, to: number) => PromiseLike<Answer<T[] | null>>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const some = must(await ask(rows.length, rows.length + ROWS_AT_ONCE - 1)) ?? [];
    rows.push(...some);
    if (some.length < ROWS_AT_ONCE) return rows;
  }
}

/** The ids travel in the address, which cannot be endlessly long. */
async function inParts<T>(ids: readonly T[], use: (some: T[]) => Promise<unknown>): Promise<void> {
  for (let n = 0; n < ids.length; n += 100) await use(ids.slice(n, n + 100));
}

const link = ({ profile_id, student_id }: { profile_id: string; student_id: string | null }) => `${profile_id} ${student_id}`;

function groupBy<T, K>(items: readonly T[], keyOf: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) groups.set(keyOf(item), [...(groups.get(keyOf(item)) ?? []), item]);
  return groups;
}

const split = <T>(items: readonly T[], test: (item: T) => boolean): [T[], T[]] => [items.filter(test), items.filter((item) => !test(item))];

const codeOf = (error: unknown): string => {
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
  return typeof code === 'string' && code !== '' ? code : 'unknown';
};
