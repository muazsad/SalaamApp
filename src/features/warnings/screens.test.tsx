// The early warnings in the admin's summary, in the real routes, with the server made up.
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import '../../../jest.app';

import * as auth from '@/features/auth/api';
import * as grades from '@/features/grades/api';
import * as students from '@/features/students/api';
import * as summary from '@/features/summary/api';
import { queryClient } from '@/lib/query';

import * as api from './api';
import type { Warning } from './types';

jest.mock('@/features/auth/api');
jest.mock('@/features/grades/api');
jest.mock('@/features/recitations/api');
jest.mock('@/features/students/api');
jest.mock('@/features/summary/api');
jest.mock('./api');

const server = jest.mocked(api);
const FINE: Omit<Warning, 'student_id'> = { last_sabaq: '2026-12-29', no_sabaq: null, unheard: [], fails: [] };

const find = (name: string | RegExp, role = 'button') => waitFor(() => screen.getAllByRole(role, { name }).at(-1)!);
const tap = async (name: string | RegExp) => fireEvent.press(await find(name));
const open = (address = '/staff/summary') => renderRouter('./src/app', { initialUrl: address });
const DONE = 'Attendance and lessons are entered for every class.';
const signedInAs = (isAdmin: boolean) => jest.mocked(auth.getMe).mockResolvedValue({ fullName: 'Salma Example', email: null, staffName: 'Ustadha Salma', isAdmin, isParent: false });

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-30T17:00:00Z'), advanceTimers: true });
  jest.clearAllMocks();
  queryClient.clear();
  jest.mocked(auth.isConnectedToDatabase).mockReturnValue(true);
  jest.mocked(auth.onUserChange).mockReturnValue(() => {});
  jest.mocked(auth.getUserId).mockResolvedValue('me');
  signedInAs(true);
  jest.mocked(summary.getToday).mockResolvedValue({ classes: [], school_break: null });
  jest.mocked(grades.getLowGrades).mockResolvedValue([]);
  jest.mocked(grades.getCourses).mockResolvedValue([]);
  jest.mocked(students.getSchool).mockResolvedValue({ time_zone: 'America/New_York', school_days: [1, 2, 3, 4, 6], study_days_per_year: 200, classes: [{ id: 'class-1', name: 'Class 1' }] });
  jest.mocked(students.getStudents).mockResolvedValue(
    ['Aisha', 'Musa', 'Yusuf'].map((name) => ({ id: name.toLowerCase(), full_name: `${name} Example`, class_id: 'class-1', current_juz: 5, attendance: null, alert: null })),
  );
  jest.mocked(students.getDetails).mockResolvedValue({ setup: null, finished: [], tests: [], booked: null, sabaqs: [], attendance: [] });
  jest.mocked(students.getWeek).mockResolvedValue({ lessons: [], attendance: [] });
  server.getWarnings.mockResolvedValue([
    { ...FINE, student_id: 'aisha', unheard: [2, 5] },
    { ...FINE, student_id: 'gone' }, // left the school since the list was loaded
    { ...FINE, student_id: 'musa', no_sabaq: 8 },
  ]);
});
afterEach(() => jest.useRealTimers());

test('an admin sees who is falling behind and why, and a tap opens the student', async () => {
  await open();
  await find('Early warnings', 'header');
  const rows = await waitFor(() => screen.getAllByRole('button', { name: /school days$/ }));
  expect(rows.map(({ props }) => props.accessibilityLabel)).toEqual([
    'Musa Example, No new sabaq for 8 school days',
    'Aisha Example, Juz 2 and 5 not heard for more than 21 school days',
  ]);
  await tap(/^Musa Example, No new sabaq/);
  await find('Musa Example', 'header');
  await tap('Back');
  await find('Summary', 'header');
});

test('without any warnings nothing shows about them', async () => {
  server.getWarnings.mockResolvedValue([]);
  await open();
  await screen.findByText(DONE);
  await waitFor(() => expect(server.getWarnings).toHaveBeenCalled());
  expect(screen.queryByText('Early warnings')).toBeNull();
});

test('a teacher sees nothing of it, and the app does not ask', async () => {
  signedInAs(false);
  await open('/staff/students');
  await find(/^Musa Example/);
  expect(screen.queryByText(/warning|school days/i)).toBeNull();
  expect(server.getWarnings).not.toHaveBeenCalled();
});

test('when they do not load, an admin is told, and the rest of the summary still shows', async () => {
  const lost = new Error('no connection');
  server.getWarnings.mockRejectedValueOnce(lost).mockRejectedValueOnce(lost);
  await open();
  await screen.findByText(DONE);
  expect(await screen.findByText(/^Could not load the early warnings\./, undefined, { timeout: 4000 })).toBeOnTheScreen();
  await tap('Try again');
  await find(/^Musa Example, No new sabaq/);
});
