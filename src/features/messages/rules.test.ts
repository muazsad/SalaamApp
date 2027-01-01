import type { Me } from '@/features/auth/rules';

import { phoneFor } from './phone';
import { absenceAlert, dayInAddress, getsMessages, placeFor } from './rules';

const YUSUF = '00000000-0000-4000-8000-000000000301';
const me = (rest: Partial<Me>): Me => ({ fullName: 'Test', email: null, staffName: null, isAdmin: false, isParent: false, ...rest });

test('parents and admins get messages, and a teacher who is neither does not', () => {
  expect([me({ isParent: true }), me({ staffName: 'A', isAdmin: true }), me({ staffName: 'A' })].map(getsMessages)).toEqual([true, true, false]);
});

test('a message opens its own child and day, the list with attendance, the summary with the reports, or the daily record under a new announcement', () => {
  expect(placeFor({ open: 'day', message: 7, child: YUSUF, day: '2027-01-06' })).toEqual({ pathname: '/parent/record', params: { child: YUSUF, day: '2027-01-06', message: 7 } });
  expect(placeFor({ open: 'attendance', message: 7 })).toEqual({ pathname: '/staff/students', params: { message: 7 } });
  expect(placeFor({ open: 'reports', message: 7 })).toEqual({ pathname: '/staff/summary', params: { message: 7 } });
  expect(placeFor({ open: 'announcements', message: 7 })).toEqual({ pathname: '/parent/record', params: { message: 7 } });
});

test.each([[undefined], ['/staff/manage'], [{}], [{ url: 'https://example.com' }], [{ open: 'day', message: 7, child: '../staff', day: '2027-01-06' }], [{ open: 'day', message: 7, child: YUSUF, day: '2027-02-30' }]])(
  'a message that says %j opens nothing',
  (data) => expect(placeFor(data)).toBeNull(),
);

test('an address without a proper child and day is the ordinary daily record', () => {
  expect(dayInAddress({ child: YUSUF, day: '2027-01-06', message: '7' })).toEqual({ child: YUSUF, day: '2027-01-06' });
  for (const params of [{}, { child: YUSUF }, { child: YUSUF, day: 'yesterday' }, { child: [YUSUF], day: '2027-01-06' }]) expect(dayInAddress(params)).toBeNull();
});

test('the time that parents will be told is the school’s own', () => {
  const alert = { profile_id: 'mother', after_correction: false, send_after: '2027-01-06T14:05:00+00:00', sent_at: null, attempts: 0, last_error: null };
  const now = new Date('2027-01-06T13:10:00Z');
  expect(absenceAlert([alert], 'America/New_York', [], now)).toEqual({ state: 'waiting', at: '9:05' });
  expect(absenceAlert([alert], 'America/Los_Angeles', [], now)).toEqual({ state: 'waiting', at: '6:05' });
  expect(absenceAlert([{ ...alert, send_after: '2027-01-06T17:30:00+00:00' }], 'America/New_York', [], now)).toEqual({ state: 'waiting', at: '12:30' });
  expect(absenceAlert([], 'America/New_York', [], now)).toEqual({ state: 'nobody' });
});

test('a made-up phone is only ever used with a local database', () => {
  const kinds = [true, false].flatMap((canGetPush) =>
    ['project', undefined].flatMap((projectId) => [true, false].map((isLocalDatabase) => phoneFor({ canGetPush, projectId, isLocalDatabase })?.isStandIn ?? null)),
  );
  //                     a build with a project   a build without one   Expo Go or a browser
  expect(kinds).toEqual([false, false, /*     */ true, null, /*     */ true, null, true, null]);
});
