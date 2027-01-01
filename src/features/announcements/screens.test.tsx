// A parent reads what the school wrote, in the real routes, with the server made up.
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import '../../../jest.app';

import * as absences from '@/features/absences/api';
import * as auth from '@/features/auth/api';
import * as children from '@/features/children/api';
import { queryClient } from '@/lib/query';

import * as api from './api';

jest.mock('./api');
jest.mock('@/features/absences/api');
jest.mock('@/features/auth/api');
jest.mock('@/features/children/api');

const server = jest.mocked(api);
const noConnection = new Error('no connection');
let all: api.MyAnnouncement[];
const readOne = async (id: string) => void (all = all.map((one) => (one.id === id ? { ...one, is_new: false } : one)));

const find = (name: string | RegExp, role = 'button') => waitFor(() => screen.getAllByRole(role, { name }).at(-1)!);
const tap = async (name: string | RegExp, role = 'button') => fireEvent.press(await find(name, role));
const sees = async (text: string | RegExp) => waitFor(() => expect(screen.getAllByText(text).length).toBeGreaterThan(0));
const gone = (text: string | RegExp) => waitFor(() => expect(screen.queryByText(text)).toBeNull());

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date('2026-12-30T17:00:00Z'), advanceTimers: true });
  jest.clearAllMocks();
  queryClient.clear();
  all = [
    { id: 'trip', text: 'The library on Thursday', classes: ['Class 1', 'Class 2'], posted_on: '2026-12-30', is_new: true },
    { id: 'photo', text: 'Picture day', classes: null, posted_on: '2026-12-29', is_new: true },
    { id: 'old', text: 'Use the side entrance', classes: null, posted_on: '2025-12-01', is_new: false },
  ];
  jest.mocked(auth.isConnectedToDatabase).mockReturnValue(true);
  jest.mocked(auth.onUserChange).mockReturnValue(() => {});
  jest.mocked(auth.getUserId).mockResolvedValue('me');
  jest.mocked(auth.getMe).mockResolvedValue({ fullName: 'Amina Example', email: null, staffName: null, isAdmin: false, isParent: true });
  jest.mocked(children.getParentHome).mockResolvedValue({
    time_zone: 'America/New_York', school_days: [1, 2, 3, 4, 6], children: [{ id: 'yusuf', full_name: 'Yusuf Example', left_on: null, latest: null }],
  });
  jest.mocked(children.getWeek).mockResolvedValue({ lessons: [], attendance: [] });
  jest.mocked(children.getNext).mockResolvedValue([]);
  jest.mocked(absences.getReports).mockResolvedValue([]);
  server.getAnnouncements.mockImplementation(async () => all);
  server.markRead.mockImplementation(readOne);
});
afterEach(() => jest.useRealTimers());

const open = () => renderRouter('./src/app', { initialUrl: '/parent/record' });

test('a parent reads the new ones one after the other, and finds them all again', async () => {
  await open();
  await sees('From the school, 2 new');
  await sees('The library on Thursday');
  await sees('Wednesday 30 December, for Class 1 and Class 2');
  expect(screen.queryByText('Picture day')).toBeNull();
  await tap('I have read it');
  await sees('From the school');
  await sees('Picture day');
  await sees('Tuesday 29 December');
  await tap('I have read it');
  await gone('Picture day');
  expect(screen.queryByText('From the school')).toBeNull();
  await tap('Announcements');
  for (const text of ['The library on Thursday', 'Picture day', 'Use the side entrance', 'Monday 1 December 2025']) await sees(text);
});

test('a new one shows within a minute, without leaving the page', async () => {
  const later = all;
  all = [];
  await open();
  await find('Report an absence');
  all = later;
  await act(async () => jest.advanceTimersByTimeAsync(60_000));
  await sees('The library on Thursday');
});

test('without a connection it stays, and says so', async () => {
  server.markRead.mockRejectedValueOnce(noConnection);
  await open();
  await tap('I have read it');
  await sees('Not saved. Check the connection and try again.');
  await sees('The library on Thursday');
  await tap('I have read it');
  await sees('Picture day');
  expect(screen.queryByText('Not saved. Check the connection and try again.')).toBeNull();
});

test('when only the answer got lost, it is read', async () => {
  server.markRead.mockImplementationOnce(async (id) => {
    await readOne(id);
    throw noConnection;
  });
  await open();
  await tap('I have read it');
  await sees('Picture day');
  expect(screen.queryByText('Not saved. Check the connection and try again.')).toBeNull();
});

test('announcements that do not load leave the daily record alone, and can be asked for again', async () => {
  server.getAnnouncements.mockRejectedValue(noConnection);
  await open();
  expect(await screen.findByText(/^Could not load the announcements\./, undefined, { timeout: 4000 })).toBeOnTheScreen();
  await find('Report an absence');
  server.getAnnouncements.mockImplementation(async () => all);
  await tap('Try again');
  await sees('The library on Thursday');
});

test('a school that wrote nothing shows nothing', async () => {
  all = [];
  await open();
  await find('Report an absence');
  await waitFor(() => expect(server.getAnnouncements).toHaveBeenCalled());
  expect(screen.queryByRole('button', { name: 'Announcements' })).toBeNull();
});
