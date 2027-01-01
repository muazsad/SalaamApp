// The notice for admins, and what staff see about the parents' alert.
import { type AlertState, alertState, announcementNotice, dayOfDecision, isTooLate, type QueuedAlert, reportNotice, reviewNotice } from '../../../supabase/functions/_shared/messages';

test('one notice names every absent student', () => {
  expect(reviewNotice(['Yusuf'])).toEqual({ title: 'Yusuf is marked absent', body: 'If this is wrong, please correct it before parents are told.' });
  expect(reviewNotice(['Yusuf', 'Aisha', 'Musa'])).toEqual({
    title: '3 students are marked absent',
    body: 'Aisha, Musa and Yusuf. If one is wrong, please correct it before parents are told.',
  });
});

test('one notice names every student whose absence was reported, and each of them once', () => {
  const body = 'Open the app to see the days and to answer.';
  expect(reportNotice(['Yusuf'])).toEqual({ title: 'Absence reported for Yusuf', body });
  expect(reportNotice(['Yusuf', 'Aisha', 'Yusuf'])).toEqual({ title: '3 absences reported', body: `Aisha and Yusuf. ${body}` });
  expect(reportNotice(['Yusuf', 'Yusuf'])).toEqual({ title: '2 absences reported', body: `Yusuf. ${body}` });
});

test('one notice counts the new announcements', () => {
  expect([1, 2].map(announcementNotice)).toEqual([
    { title: 'New announcement', body: 'Open the app to read it.' },
    { title: '2 new announcements', body: 'Open the app to read them.' },
  ]);
});

test('a decision opens today, and the last day of an absence that is over', () => {
  expect(['2027-01-04', '2027-01-06', '2027-02-20'].map((last) => dayOfDecision(last, '2027-01-06'))).toEqual(['2027-01-04', '2027-01-06', '2027-01-06']);
});

test('an absence is only news on the same day, and a daily record also later', () => {
  expect(isTooLate({ kind: 'absence', day: '2027-01-06' }, '2027-01-06')).toBe(false);
  expect(isTooLate({ kind: 'absence', day: '2027-01-06' }, '2027-01-07')).toBe(true);
  expect(isTooLate({ kind: 'absence_correction', day: '2027-01-06' }, '2027-01-07')).toBe(true);
  expect(isTooLate({ kind: 'daily_record', day: '2027-01-06' }, '2027-01-07')).toBe(false);
  expect(isTooLate({ kind: 'absence_report', day: null }, '2027-01-07')).toBe(false);
  expect(isTooLate({ kind: 'absence_decision', day: null }, '2027-01-07')).toBe(false);
  expect(isTooLate({ kind: 'announcement', day: null }, '2027-01-07')).toBe(false);
});

const NOW = new Date('2027-01-06T14:05:00Z');
const alert = (rest: Partial<QueuedAlert> = {}): QueuedAlert => ({ profile_id: 'mother', after_correction: false, send_after: '2027-01-06T15:05:00+00:00', sent_at: null, attempts: 0, last_error: null, ...rest });
const TOLD = alert({ attempts: 1, sent_at: '2027-01-06T14:01:00+00:00' });
const NO_PHONE = alert({ attempts: 1, last_error: 'no_phone' });
const WAITING: AlertState = { state: 'waiting', until: '2027-01-06T15:05:00+00:00' };

test.each<[string, QueuedAlert[], AlertState]>([
  ['no parent is linked', [], { state: 'nobody' }],
  ['it is not time yet', [alert(), alert()], WAITING],
  ['one parent was told', [TOLD, NO_PHONE], { state: 'told' }],
  ['no parent has a phone', [NO_PHONE, NO_PHONE], { state: 'not_reached' }],
  ['one parent has no phone, the other is still waiting', [NO_PHONE, alert()], WAITING],
  ['Expo was busy, and it is tried again', [alert({ attempts: 1, last_error: 'http_503' })], WAITING],
  ['it was tried five times', [alert({ attempts: 5, last_error: 'http_503' })], { state: 'not_reached' }],
  ['Expo took it, but the phone never got it', [{ ...TOLD, last_error: 'not_delivered' }], { state: 'not_reached' }],
  ['it was stopped', [alert({ attempts: 1, send_after: 'infinity' })], { state: 'not_reached' }],
  ['the sender is a minute late', [alert({ send_after: '2027-01-06T14:04:00+00:00' })], { state: 'waiting', until: '2027-01-06T14:04:00+00:00' }],
  ['the sender does not run at all', [alert({ send_after: '2027-01-06T13:59:00+00:00' })], { state: 'not_reached' }],
])('%s', (_, alerts, state) => expect(alertState(alerts, NOW)).toEqual(state));

const FATHER = { profile_id: 'father' };
test.each<[string, QueuedAlert[], AlertState]>([
  ['the alert of the one who reported it waits for ever', [alert({ send_after: '2027-01-06T13:00:00+00:00' })], { state: 'reported' }],
  ['the other parent cannot be reached, but one knows', [alert(), { ...NO_PHONE, ...FATHER }], { state: 'reported' }],
  ['the other parent was told', [alert(), { ...TOLD, ...FATHER }], { state: 'told' }],
  ['they heard since that the child is at school', [{ ...NO_PHONE, after_correction: true }], { state: 'not_reached' }],
  ['the one who reported it is no parent any more', [alert(FATHER)], WAITING],
])('reported by a mother: %s', (_, alerts, state) => expect(alertState(alerts, NOW, ['mother', null])).toEqual(state));
