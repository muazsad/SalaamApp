// An admin records what a parent signed, on the parent's page under Manage, in the real routes. The school lives in
// this file. What the database refuses is in supabase/tests/29_texting.sql.
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import '../../../jest.app';

import * as auth from '@/features/auth/api';
import * as people from '@/features/people/api';
import type { Everyone, Person } from '@/features/people/types';
import { queryClient } from '@/lib/query';

import * as api from './api';
import { ChangedMeanwhile, StoppedSince } from './problems';
import type { Agreement, Texts } from './types';

jest.mock('@/features/auth/api');
jest.mock('@/features/people/api');
jest.mock('./api');

const server = jest.mocked(api);
const NEW = 'January 2027';
const JANUARY = { version: NEW, words: 'Yes, the school may text me about my child’s school day.' };
const OLDER = { version: 'June 2026', words: 'The older words.' };
const ME: Person = { id: 'me', full_name: 'Salma Example', email: 'admin@example.com', phone: null, staff: { display_name: 'Salma', is_admin: true, is_active: true, class_ids: [] }, child_ids: [], messages_on: false };
const AMINA: Person = { id: 'amina', full_name: 'Amina Example', email: null, phone: '+14135550123', staff: null, child_ids: ['yusuf'], messages_on: false };
const SCHOOL: Everyone = {
  me: 'me',
  settings: { school_name: 'Made-up School', time_zone: 'America/New_York', school_days: [1, 2, 3, 4, 6], starts_at: '08:00:00', daily_message_at: '17:00:00', absence_alert_minutes: 60, study_days_per_year: 200 },
  classes: [{ id: 'a', name: 'Class A' }],
  students: [{ id: 'yusuf', full_name: 'Yusuf Example', class_id: 'a', schedule_id: null, left_on: null }],
  courses: [],
  breaks: [],
  schedules: [],
  announcements: [],
  people: [ME, AMINA],
};
const AGREED: Agreement = { id: 'one', agreed_on: '2026-12-28', how: 'later_form', wording: NEW, confirmation: 'waiting', ended_by: null, ended_at: null };

let texts: Texts;
const asNow = (changes: Partial<Texts>) => (texts = { ...texts, ...changes });
const withPhone = (phone: string | null) => jest.mocked(people.getEveryone).mockResolvedValue({ ...SCHOOL, people: [ME, { ...AMINA, phone }] });

const find = (name: string | RegExp, role = 'button') => waitFor(() => screen.getAllByRole(role, { name }).at(-1)!);
const tap = async (name: string | RegExp) => fireEvent.press(await find(name));
const sees = async (text: string | RegExp) => waitFor(() => expect(screen.getAllByText(text).length).toBeGreaterThan(0));
const open = async (id = 'amina') => renderRouter('./src/app', { initialUrl: `/staff/manage/people/${id}` });

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-30T17:00:00Z'), advanceTimers: true });
  jest.clearAllMocks();
  queryClient.clear();
  jest.mocked(auth.isConnectedToDatabase).mockReturnValue(true);
  jest.mocked(auth.onUserChange).mockReturnValue(() => {});
  jest.mocked(auth.getUserId).mockResolvedValue('me');
  jest.mocked(auth.getMe).mockResolvedValue({ fullName: 'Salma Example', email: 'admin@example.com', staffName: 'Salma', isAdmin: true, isParent: false });
  jest.mocked(people.getEveryone).mockResolvedValue(SCHOOL);
  texts = { is_on: false, agreement: null, stopped_at: null, wordings: [JANUARY] };
  server.getTexts.mockImplementation(async () => texts);
  server.recordAgreement.mockImplementation(async (id, _person, _phone, row) => void asNow({ agreement: { ...AGREED, id, ...row } }));
  server.endAgreement.mockImplementation(async () => void asNow({ agreement: { ...texts.agreement!, ended_by: 'school', ended_at: '2026-12-30T17:00:00Z' } }));
});
afterEach(() => jest.useRealTimers());

test('an admin copies an agreement from the form, and later stops the texts', async () => {
  await open();
  await sees('The school does not send texts yet. An agreement can be recorded before it does.');
  await sees('They have not agreed to texts, so they get none.');
  await tap('Record an agreement');
  await sees('Copy this from the form that Amina Example signed. It has to be for (413) 555-0123.');
  await sees(JANUARY.words); // to hold next to the paper
  expect(await find('Choose the day on the form')).toBeDisabled();
  await tap('Choose the day');
  expect(await find('Thursday 31 December 2026')).toBeDisabled(); // tomorrow
  expect(await find('The month after')).toBeDisabled();
  await tap('Monday 28 December 2026');
  expect(await find('Choose the form')).toBeDisabled();
  await tap('The enrollment form');
  await tap('Save the agreement');
  await sees('Agreed on Monday 28 December, on the enrollment form (January 2027).');
  await sees('They get a text that confirms it once the school starts texting.');
  expect(server.recordAgreement).toHaveBeenCalledWith(expect.any(String), 'amina', '+14135550123', { agreed_on: '2026-12-28', how: 'enrollment_form', wording: NEW });

  await tap('Stop the texts');
  await tap('Keep the agreement');
  expect(server.endAgreement).not.toHaveBeenCalled();
  await tap('Stop the texts');
  await tap('Stop the texts');
  await sees('The agreement was taken back on Wednesday 30 December.');
  expect(server.endAgreement).toHaveBeenCalledTimes(1);
  await find('Record an agreement');
});

test('with more than one wording, the admin says which is on the form', async () => {
  asNow({ wordings: [JANUARY, OLDER] });
  await open();
  await tap('Record an agreement');
  await tap('Choose the day');
  await tap('Wednesday 30 December 2026');
  await tap('A form they signed later');
  expect(await find('Choose the words on the form')).toBeDisabled();
  await tap('June 2026');
  await sees('The older words.');
  await tap('Save the agreement');
  await sees(/June 2026/);
  expect(server.recordAgreement.mock.calls[0][3]).toEqual({ agreed_on: '2026-12-30', how: 'later_form', wording: 'June 2026' });
});

test.each([
  [new Error('no connection'), 'Not saved. Check the connection and try again.'],
  [new StoppedSince(), 'Not saved. This number replied STOP after that day. It needs a form that was signed later.'],
  [new ChangedMeanwhile(), 'Not saved. Someone else has just changed this. Press Cancel and look again.'],
])('a save that fails says why, and trying again is the same agreement', async (error, words) => {
  server.recordAgreement.mockRejectedValueOnce(error);
  await open();
  await tap('Record an agreement');
  await tap('Choose the day');
  await tap('Monday 28 December 2026');
  await tap('The enrollment form');
  await tap('Save the agreement');
  await sees(words);
  await tap('Save the agreement');
  await sees(/^Agreed on/);
  const [first, second] = server.recordAgreement.mock.calls;
  expect(second).toEqual(first);
});

test('a number that is changed while the form is open is not agreed to by accident', async () => {
  server.recordAgreement.mockImplementationOnce(async () => {
    withPhone(null);
    throw new ChangedMeanwhile();
  });
  await open();
  await tap('Record an agreement');
  await tap('Choose the day');
  await tap('Monday 28 December 2026');
  await tap('The enrollment form');
  await tap('Save the agreement');
  await sees('Not saved. Someone else has just changed this. Press Cancel and look again.');
  await sees('Copy this from the form that Amina Example signed. It has to be for (413) 555-0123.');
  await tap('Cancel');
  await tap('Leave');
  await sees('To record an agreement, add their mobile number under Contact first.');
});

test('a text to confirm that could not be sent is tried again', async () => {
  asNow({ is_on: true, agreement: { ...AGREED, confirmation: 'not_sent' } });
  server.confirmAgain.mockRejectedValueOnce(new Error('no connection')).mockImplementationOnce(async () => void asNow({ agreement: AGREED }));
  await open();
  await sees('The text that confirms it could not be sent, so they get no other texts. Please check the number with them, and then try again.');
  await tap('Send it again');
  await sees('Not saved. Check the connection and try again.');
  await tap('Send it again');
  await sees('A text that confirms it is on its way. Other texts start after it.');
  expect(server.confirmAgain.mock.calls).toEqual([['one'], ['one']]);
  expect(screen.queryByRole('button', { name: 'Send it again' })).toBeNull();
});

test('while texting is off there is nothing to press for it, and the page does not say so', async () => {
  asNow({ agreement: { ...AGREED, confirmation: 'not_sent' } });
  await open();
  await sees('The text that confirms it could not be sent. Please check the number with them. It can be sent again once the school sends texts.');
  expect(screen.queryByText(/try again/)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Send it again' })).toBeNull();
});

test('leaving the form asks first', async () => {
  await open();
  await tap('Record an agreement');
  await tap('The enrollment form');
  await tap('Cancel');
  await sees('What you changed for Amina Example will be lost.');
  await tap('Leave');
  await find('Record an agreement');
});

test.each<[string, Partial<Texts>, string]>([
  ['confirmed', { is_on: true, agreement: { ...AGREED, confirmation: 'sent' } }, 'They got a text that confirms it.'],
  ['on its way', { is_on: true, agreement: AGREED }, 'A text that confirms it is on its way. Other texts start after it.'],
  ['not confirmed', { is_on: true, agreement: { ...AGREED, confirmation: 'failed' } }, 'The text that confirms it did not arrive. Please check the number with them.'],
  ['another number', { agreement: { ...AGREED, ended_by: 'new_number', ended_at: '2026-12-29T17:00:00Z' } }, 'Their number changed on Tuesday 29 December. They agreed for the old one only, so they have to agree again.'],
  ['a STOP', { stopped_at: '2026-12-30T02:00:00Z', agreement: { ...AGREED, ended_by: 'stop', ended_at: '2026-12-30T02:00:00Z' } }, 'This number replied STOP on Tuesday 29 December. To get texts again, they text START from that phone to the school’s number, and sign a form that day or later.'],
  ['a STOP and then START', { agreement: { ...AGREED, ended_by: 'stop', ended_at: '2026-12-30T17:00:00Z' } }, 'They replied STOP on Wednesday 30 December, so they get no texts.'],
  ['no words yet', { wordings: [] }, 'An agreement can be recorded once the school has adopted the words of the form.'],
])('says how it stands: %s', async (_, now, words) => {
  asNow(now);
  await open();
  await sees(words);
  if (now.is_on) expect(screen.queryByText(/does not send texts yet/)).toBeNull();
  expect(screen.queryAllByRole('button', { name: 'Record an agreement' })).toHaveLength(now.agreement?.ended_by || now.stopped_at ? 1 : 0);
});

test.each([
  [null, 'To record an agreement, add their mobile number under Contact first.'],
  ['+442079460123', 'Only numbers in the United States and Canada can get texts.'],
])('with the number %s it says what is missing', async (phone, words) => {
  withPhone(phone);
  await open();
  await sees(words);
  expect(screen.queryByRole('button', { name: 'Record an agreement' })).toBeNull();
});

test('only a parent has this part, and a load that fails offers to try again', async () => {
  server.getTexts.mockRejectedValue(new Error('no connection'));
  await open('me');
  await find('Login', 'header');
  expect(screen.queryByRole('header', { name: 'Texts' })).toBeNull();
  await screen.unmount();

  await open();
  // It tries twice by itself first.
  expect(await screen.findByText('Could not load whether they agreed to texts.', undefined, { timeout: 4000 })).toBeOnTheScreen();
  server.getTexts.mockImplementation(async () => texts);
  await tap('Try again');
  await sees('They have not agreed to texts, so they get none.');
});
