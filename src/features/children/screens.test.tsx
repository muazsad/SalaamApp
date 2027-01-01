// Goes through the parent screens the way a parent does, in the real routes, with the server made up.
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import '../../../jest.app';

import * as absences from '@/features/absences/api';
import * as announcements from '@/features/announcements/api';
import * as auth from '@/features/auth/api';
import * as grades from '@/features/grades/api';
import type { Course } from '@/features/grades/types';
import { queryClient } from '@/lib/query';

import * as api from './api';
import type { Child, Lesson, Next, Progress, Week } from './types';

jest.mock('@/features/absences/api');
jest.mock('@/features/announcements/api');
jest.mock('@/features/auth/api');
jest.mock('@/features/grades/api');
jest.mock('./api');

const server = jest.mocked(api);
const YUSUF: Child = { id: 'yusuf', full_name: 'Yusuf Example', left_on: null, latest: '2026-12-29' };
const SAFIYA: Child = { id: 'safiya', full_name: 'Safiya Example', left_on: null, latest: null };

const lesson = (day: string, more: Partial<Lesson>): Lesson => ({
  id: `${day} ${more.kind} ${more.slot}`, day, kind: 'sabaq', slot: 1, start_surah: 4, start_ayah: 75, end_surah: 4, end_ayah: 76,
  result: 'good', note: null, teacher: 'Ustadh Kareem', ...more,
});
const LESSONS = [
  lesson('2026-12-29', { note: 'Fluent sabaq today.' }),
  lesson('2026-12-29', { kind: 'sabaq_para', juz: 5, page_from: 82, page_to: 89, result: 'mistakes' }),
  lesson('2026-12-29', { kind: 'dhor', juz: 2, quarters: [1, 2], result: 'fail' }),
  lesson('2026-12-28', { start_ayah: 73, end_ayah: 74 }),
  lesson('2026-12-18', { kind: 'juz_test', juz: 4, quarters: [1, 2, 3, 4] }), // a Friday
];
const ATTENDANCE: Week['attendance'] = [
  { day: '2026-12-29', status: 'present', arrived_at: null },
  { day: '2026-12-28', status: 'late', arrived_at: null },
  { day: '2026-12-26', status: 'absent', arrived_at: null },
];
const NEXT: Next[] = [
  { kind: 'sabaq', slot: 1, start_surah: 4, start_ayah: 77 },
  { kind: 'juz_test', slot: 1, juz: 5, quarters: [1, 2, 3, 4], due_on: '2027-01-09' },
];
const PROGRESS: Progress = {
  current_juz: 5,
  finished: [{ juz: 4, finished_on: '2026-12-18' }],
  tests: [{ id: 'test', day: '2026-12-18', kind: 'juz_test', juz: 4, quarters: [1, 2, 3, 4], result: 'good' }],
  booked: NEXT[1],
  sabaqs: [{ day: '2026-12-29', lines: 7, result: 'good' }],
};

const MATH: Course = {
  id: 'math',
  name: 'Math',
  grades: [['2026-12-22', 65, 40, 2], ['2026-12-15', 91.5, null, null], ['2026-12-08', 80, null, null], ['2026-12-01', 82, null, null], ['2026-11-24', 84, null, null]].map(
    ([day, grade, percent_complete, missing_work]) => ({ id: day as string, day, grade, percent_complete, missing_work }) as Course['grades'][number],
  ),
  known: { grade: [{ day: '2026-12-22', value: 65 }], percent_complete: [{ day: '2026-12-22', value: 40 }], missing_work: [{ day: '2026-12-22', value: 2 }] },
};
const NEW_CLASS: Course = { id: 'science', name: 'Science', grades: [], known: { grade: [], percent_complete: [], missing_work: [] } };

const press = async (name: string | RegExp, role = 'button') =>
  fireEvent.press(await waitFor(() => screen.getAllByRole(role, { name }).at(-1)!));
const sees = async (text: string | RegExp) => expect(await screen.findByText(text)).toBeOnTheScreen();
const open = (address = '/') => renderRouter('./src/app', { initialUrl: address });

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-30T17:00:00Z'), advanceTimers: true });
  jest.clearAllMocks();
  queryClient.clear();
  jest.mocked(auth.isConnectedToDatabase).mockReturnValue(true);
  jest.mocked(auth.onUserChange).mockReturnValue(() => {});
  jest.mocked(auth.getUserId).mockResolvedValue('parent');
  jest.mocked(auth.getMe).mockResolvedValue({ fullName: 'Amina Example', email: null, staffName: null, isAdmin: false, isParent: true });
  server.getParentHome.mockResolvedValue({ time_zone: 'America/New_York', school_days: [1, 2, 3, 4, 6], children: [YUSUF] });
  jest.mocked(announcements.getAnnouncements).mockResolvedValue([]);
  jest.mocked(absences.getReports).mockResolvedValue([]);
  server.getWeek.mockImplementation(async (id, from, to) => {
    const inWeek = ({ day }: { day: string }) => id === 'yusuf' && day >= from && day <= to;
    return { lessons: LESSONS.filter(inWeek), attendance: ATTENDANCE.filter(inWeek) };
  });
  server.getNext.mockImplementation(async (id) => (id === 'yusuf' ? NEXT : []));
  server.getProgress.mockResolvedValue(PROGRESS);
  server.getLastHeard.mockResolvedValue('2026-12-22');
  jest.mocked(grades.getCourses).mockImplementation(async (id) => (id === 'yusuf' ? [MATH, NEW_CLASS] : []));
});
afterEach(() => jest.useRealTimers());

test('opens on the latest day with a record, and shows what is next', async () => {
  await open();
  await sees('Tuesday 29 December');
  await sees('Present');
  expect(screen.getByLabelText('Sabaq: An-Nisa 75 to 76. Good')).toBeOnTheScreen();
  expect(screen.getByLabelText('Sabaq para: Juz 5, pages 82 to 89. Passed with mistakes')).toBeOnTheScreen();
  expect(screen.getByLabelText('Dhor: First half of Juz 2. To repeat')).toBeOnTheScreen();
  await sees('Ustadh Kareem');
  await sees('Fluent sabaq today.');
  expect(await screen.findByLabelText('Sabaq: From An-Nisa 77')).toBeOnTheScreen();
  expect(screen.getByLabelText('Juz test: Juz 5, on Saturday 9 January 2027')).toBeOnTheScreen();
  // One child, so there is nobody to switch to.
  expect(screen.queryByRole('button', { name: /choose another child/ })).toBeNull();
});

test('any past day can be opened, and only the latest shows what is next', async () => {
  await open();
  await press('Monday 28 December');
  await sees('Late');
  expect(screen.getByLabelText('Sabaq: An-Nisa 73 to 74. Good')).toBeOnTheScreen();
  expect(screen.queryByText('What is next')).toBeNull();

  await press('The week before');
  await sees('Saturday 26 December');
  await sees('Absent');
  await sees('Nothing was recorded on this day.');

  await press('The week before');
  await sees('Friday 18 December'); // not a school day, but it has a record
  expect(screen.getByLabelText('Juz test: Juz 4. Good')).toBeOnTheScreen();

  await press('Back to the latest day');
  await sees('Tuesday 29 December');
  await sees('What is next');
});

test('a day in the future cannot be opened, nor a week', async () => {
  await open();
  expect(await waitFor(() => screen.getByRole('button', { name: 'Thursday 31 December' }))).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Wednesday 30 December' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'The week after' })).toBeDisabled();
});

test('a parent of several children can switch, on both screens', async () => {
  server.getParentHome.mockResolvedValue({ time_zone: 'America/New_York', school_days: [1, 2, 3, 4, 6], children: [YUSUF, SAFIYA] });
  await open();
  await sees('Tuesday 29 December');
  await press('Yusuf Example, choose another child');
  await press('Safiya Example');
  await sees('Nothing was recorded on this day.');
  expect(screen.queryByText('Fluent sabaq today.')).toBeNull();
  await press('Progress', 'tab');
  await waitFor(() => expect(server.getProgress).toHaveBeenCalled());
  expect(server.getProgress.mock.calls.every(([id]) => id === 'safiya')).toBe(true);
});

test('progress shows the juz, the tests and the lines', async () => {
  await open();
  await press('Progress', 'tab');
  await sees('1 of 30 finished. Now in Juz 5.');
  expect(screen.getByLabelText('Juz 5, the current one')).toBeOnTheScreen();
  expect(screen.getByLabelText('Juz 4, Friday 18 December. Good')).toBeOnTheScreen();
  await sees('Next test: Juz 5, on Saturday 9 January 2027');
  expect(screen.getByLabelText('This week: 7 lines')).toBeOnTheScreen();
  await press('Juz 4, finished');
  await sees('Marked as finished on Friday 18 December.');
  await sees('Last heard on Tuesday 22 December.');
});

test('a load that fails offers to try again, and signing out stays possible', async () => {
  server.getParentHome.mockRejectedValue(new Error('no connection'));
  await open();
  expect(await screen.findByText(/Could not load your children/, undefined, { timeout: 4000 })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Account' })).toBeOnTheScreen();
  server.getParentHome.mockResolvedValue({ time_zone: 'America/New_York', school_days: [1, 2, 3, 4, 6], children: [YUSUF] });
  server.getWeek.mockRejectedValueOnce(new Error('no connection')).mockRejectedValueOnce(new Error('no connection'));
  await press('Try again');
  expect(await screen.findByText(/Could not load the record/, undefined, { timeout: 4000 })).toBeOnTheScreen();
  await press('Try again');
  await sees('Tuesday 29 December');
});

test('pulling the screen down loads everything on it again', async () => {
  await open();
  await sees('What is next');
  const before = server.getWeek.mock.calls.length;
  const [control] = screen.root!.queryAll(({ type }) => type === 'RCTRefreshControl');
  await fireEvent(control, 'refresh');
  await waitFor(() => expect(server.getWeek.mock.calls.length).toBeGreaterThan(before));
  expect(server.getParentHome.mock.calls.length).toBeGreaterThan(1);
  expect(server.getNext.mock.calls.length).toBeGreaterThan(1);
});

test('a child who has left keeps the past, without what is next', async () => {
  server.getParentHome.mockResolvedValue({ time_zone: 'America/New_York', school_days: [1, 2, 3, 4, 6], children: [{ ...YUSUF, left_on: '2026-12-30' }] });
  await open();
  await sees('Tuesday 29 December');
  await act(async () => {});
  expect(screen.queryByText('What is next')).toBeNull();
  expect(server.getNext).not.toHaveBeenCalled();
});

test('a screen that cannot be drawn says so, and does not leave a blank page', async () => {
  const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
  server.getNext.mockResolvedValue([{ kind: 'sabaq', slot: 1 }]); // without a first ayah there is nothing to say
  await open();
  await sees(/^Something went wrong in the app/);
  server.getNext.mockResolvedValue(NEXT);
  await press('Try again');
  await sees('What is next');
  quiet.mockRestore();
});

test('grades shows each school class, and a low grade is like any other', async () => {
  await open();
  await press('Grades', 'tab');
  expect(await screen.findByLabelText('Math, last grade 65, Tuesday 22 December. 40% complete, 2 missing')).toBeOnTheScreen();
  expect(screen.getByLabelText('Science, no grade yet')).toBeOnTheScreen();
  expect(screen.getByLabelText('Tuesday 15 December, grade 91.5')).toBeOnTheScreen();
  expect(screen.queryByLabelText(/^Tuesday 22 December/)).toBeNull(); // it stands above already
  expect(screen.queryByLabelText(/24 November/)).toBeNull();
  await press('Show all 4');
  expect(screen.getByLabelText('Tuesday 24 November, grade 84')).toBeOnTheScreen();
  expect(screen.queryByText(/70|low|under|behind/i)).toBeNull();
});

test('grades are of the chosen child, and say when there are none or they do not load', async () => {
  server.getParentHome.mockResolvedValue({ time_zone: 'America/New_York', school_days: [1, 2, 3, 4, 6], children: [YUSUF, SAFIYA] });
  const fails = new Error('no connection');
  jest.mocked(grades.getCourses).mockRejectedValueOnce(fails).mockRejectedValueOnce(fails);
  await open('/parent/grades');
  expect(await screen.findByText(/^Could not load the grades\./, undefined, { timeout: 4000 })).toBeOnTheScreen();
  await press('Try again');
  await sees('Math');
  await press(/choose another child/);
  await press(/^Safiya/);
  await sees('No school classes yet.');
  expect(screen.queryByText('Math')).toBeNull();
});
