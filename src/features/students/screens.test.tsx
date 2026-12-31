// Goes through Students and Attendance the way a teacher does, in the real routes, with the server
// made up. It counts the taps for each "Done when" of Phase 3.
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import '../../../jest.app';

import * as attendance from '@/features/attendance/api';
import type { RollRow } from '@/features/attendance/status';
import * as auth from '@/features/auth/api';
import * as children from '@/features/children/api';
import { queryClient } from '@/lib/query';

import * as api from './api';
import type { ListedStudent, StudentDetails } from './types';

jest.mock('@/features/auth/api');
jest.mock('@/features/attendance/api');
jest.mock('@/features/children/api');
jest.mock('./api');
jest.mock('expo-network', () => ({ getNetworkStateAsync: async () => ({ isConnected: true }) }));

const TODAY = '2026-12-30';
const server = jest.mocked(api);
const NAMES = ['Aisha', 'Dawud', 'Hafsa', 'Ibrahim', 'Ismail', 'Musa', 'Ruqayya', 'Sumayya', 'Yusuf', 'Zaynab'];
const NEW: StudentDetails = { setup: null, finished: [], tests: [], booked: null, sabaqs: [], attendance: [] };
const KNOWN: StudentDetails = {
  setup: { lines_per_page: 15, print_name: 'Taj Company', current_juz: 5, surah_order: 'forward' },
  finished: [{ juz: 4, finished_on: '2026-12-18' }],
  tests: [{ id: 'test', day: '2026-12-18', kind: 'juz_test', juz: 4, quarters: [1, 2, 3, 4], result: 'mistakes', mistakes: 3 }],
  booked: { kind: 'juz_test', slot: 1, juz: 5, quarters: [1, 2, 3, 4], due_on: '2027-01-09' },
  sabaqs: [{ day: '2026-12-29', lines: 7, result: 'good' }],
  attendance: [{ day: '2026-12-29', status: 'present' }],
};

let roll: RollRow[];
let details: Record<string, StudentDetails>;
let taps = 0;

const find = (name: string | RegExp, role = 'button') => waitFor(() => screen.getAllByRole(role, { name }).at(-1)!);
async function tap(name: string | RegExp, role = 'button') {
  await fireEvent.press(await find(name, role));
  taps += 1;
}
const sees = async (text: string | RegExp) => expect(await screen.findByText(text)).toBeOnTheScreen();
const failsOnce = new Error('no connection');

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date('2026-12-30T17:00:00Z'), advanceTimers: true });
  jest.clearAllMocks();
  queryClient.clear();
  roll = NAMES.map((name) => ({ id: name.toLowerCase(), full_name: `${name} Example`, status: null }));
  details = { yusuf: KNOWN };
  jest.mocked(auth.isConnectedToDatabase).mockReturnValue(true);
  jest.mocked(auth.onUserChange).mockReturnValue(() => {});
  jest.mocked(auth.getUserId).mockResolvedValue('teacher');
  jest.mocked(auth.getMe).mockResolvedValue({ fullName: 'Kareem Example', email: null, staffName: 'Ustadh Kareem', isAdmin: false, isParent: false });
  jest.mocked(children.getLastHeard).mockResolvedValue('2026-12-22');
  jest.mocked(attendance.getRoll).mockImplementation(async (_class, day) => roll.map((row) => ({ ...row, status: day === TODAY ? row.status : null })));
  jest.mocked(attendance.saveAttendance).mockImplementation(async (day, { assumedPresent, marked }) => {
    if (day !== TODAY) return;
    roll = roll.map((row) => ({ ...row, status: marked.find(({ id }) => id === row.id)?.status ?? row.status ?? (assumedPresent.includes(row.id) ? 'present' : null) }));
  });
  server.getSchool.mockResolvedValue({ time_zone: 'America/New_York', school_days: [1, 2, 3, 4, 6], study_days_per_year: 200, classes: [{ id: 'class-1', name: 'Class 1' }] });
  server.getStudents.mockImplementation(async () =>
    roll.map(({ id, full_name, status }): ListedStudent => ({ id, full_name, class_id: 'class-1', current_juz: details[id]?.setup?.current_juz ?? null, attendance: status, alert: status === 'absent' ? { state: 'told' } : null })),
  );
  server.getDetails.mockImplementation(async (id) => details[id] ?? NEW);
  server.getWeek.mockImplementation(async (id, from) => ({
    lessons:
      id === 'yusuf' && from === '2026-12-21'
        ? [{ id: 'sabaq', day: '2026-12-22', kind: 'sabaq', slot: 1, start_surah: 4, start_ayah: 75, end_surah: 4, end_ayah: 76, lines: 7, mistakes: 2, result: 'mistakes', note: 'Again at home.', teacher: 'Ustadh Kareem' }]
        : [],
    attendance: id === 'yusuf' && from === '2026-12-21' ? [{ day: '2026-12-26', status: 'absent' }] : [],
  }));
  server.saveSetup.mockImplementation(async (id, day, { setup, finished }) => {
    details[id] = { ...NEW, setup, finished: finished.map((juz) => ({ juz, finished_on: day })) };
  });
  await renderRouter('./src/app', { initialUrl: '/' });
  await find('Practice class', 'header');
  taps = 0;
});
afterEach(() => jest.useRealTimers());

test('attendance for ten students takes three taps, and one to three more for each who is not present', async () => {
  await tap('Students', 'tab');
  await sees('Class 1: attendance not taken yet');
  await tap('Take attendance');
  await tap('Ibrahim Example, Present');
  await tap('Aisha Example, Present');
  await tap('Aisha Example, Late');
  await sees(/9 of 10 here/);
  await tap('Save attendance');
  await find('Correct attendance');
  expect(taps).toBe(6);
  await sees('Class 1: 9 of 10 here');
  expect(attendance.saveAttendance).toHaveBeenCalledTimes(1);
  expect(jest.mocked(attendance.saveAttendance).mock.calls[0]).toEqual([
    TODAY,
    {
      assumedPresent: ['dawud', 'hafsa', 'ismail', 'musa', 'ruqayya', 'sumayya', 'yusuf', 'zaynab'],
      marked: [{ id: 'aisha', status: 'absent' }, { id: 'ibrahim', status: 'late' }],
    },
  ]);
});

test('attendance can be corrected, and only the change is sent', async () => {
  roll = roll.map((row) => ({ ...row, status: row.id === 'aisha' ? 'absent' : 'present' }));
  await tap('Students', 'tab');
  await tap('Correct attendance');
  expect(await find('Saved')).toBeDisabled();
  await tap('Aisha Example, Absent');
  await tap('Save attendance');
  await sees('Class 1: 9 of 10 here');
  expect(jest.mocked(attendance.saveAttendance).mock.calls[0][1]).toEqual({ assumedPresent: [], marked: [{ id: 'aisha', status: 'excused' }] });
});

test('attendance that could not be saved stays on the screen, and Retry sends it', async () => {
  await tap('Students', 'tab');
  await tap('Take attendance');
  await tap('Musa Example, Present');
  jest.mocked(attendance.saveAttendance).mockRejectedValueOnce(failsOnce);
  await tap('Save attendance');
  await sees('Not saved. Check the connection and try again.');
  await find('Musa Example, Late');
  await tap('Retry');
  await sees('Class 1: 10 of 10 here');
});

test('leaving marked attendance asks first, and marks never move to another day', async () => {
  await tap('Students', 'tab');
  await tap('Take attendance');
  await tap('Musa Example, Present');
  await tap('Back');
  await tap('Keep editing');
  await tap('Wednesday 30 December, choose another day');
  await tap('Leave');
  await tap('Tuesday 29 December');
  await sees('Tuesday 29 December');
  await find('Musa Example, Present');
  await tap('Hafsa Example, Present');
  await tap('Save attendance');
  await waitFor(() => expect(jest.mocked(attendance.saveAttendance).mock.calls[0][0]).toBe('2026-12-29'));
  await sees('Tuesday 29 December'); // an earlier day stays open
});

test('a new student is asked for a set-up first, in six taps', async () => {
  await tap('Students', 'tab');
  await tap('Aisha Example, Not set up yet');
  await sees('Set up Aisha Example first');
  expect(await find('Choose the lines on a page')).toBeDisabled();
  await tap('13 lines');
  await tap('Current juz 5');
  expect(await find('Finished juz 5')).toBeDisabled();
  await tap('Juz 1 to 4 are finished');
  await tap('Save the set-up');
  await sees('13 lines a page');
  expect(taps).toBe(6);
  expect(server.saveSetup).toHaveBeenCalledWith('aisha', TODAY, {
    setup: { lines_per_page: 13, print_name: null, current_juz: 5, surah_order: 'forward' },
    finished: [1, 2, 3, 4],
    notFinished: [],
  });
  await sees('4 of 30 finished. Now in Juz 5.');
});

test('a set-up that could not be saved stays on the screen, and leaving it asks first', async () => {
  await tap('Students', 'tab');
  await tap('Yusuf Example, Juz 5');
  await tap('Change the set-up');
  await tap('Another print');
  server.saveSetup.mockRejectedValueOnce(failsOnce);
  await tap('Save the set-up');
  await sees('Not saved. Check the connection and try again.');
  expect(await find('Another print')).toBeSelected();
  await tap('Cancel');
  await tap('Leave');
  await sees('15 lines a page, Taj Company');
});

test('a past week opens in three taps and reads like the book', async () => {
  await tap('Students', 'tab');
  await tap('Yusuf Example, Juz 5');
  await tap('The week before');
  expect(await screen.findByLabelText('Sabaq: An-Nisa 75 to 76. 7 lines, 2 mistakes. Mistakes. Ustadh Kareem: Again at home.')).toBeOnTheScreen();
  expect(taps).toBe(3);
  await sees('Sabaq this week: 7 lines');
  await sees('Saturday 26 December');
  await sees('Absent');
});

test('the student page shows the juz, the tests, the pace and the finish', async () => {
  await tap('Students', 'tab');
  await tap('Yusuf Example, Juz 5');
  await sees('1 of 30 finished. Now in Juz 5.');
  await sees('Next test: Juz 5, on Saturday 9 January 2027');
  expect(screen.getByLabelText('Juz 4, Friday 18 December, 3 mistakes. Mistakes')).toBeOnTheScreen();
  expect(screen.getByLabelText('Pace: 7 lines a day over the last four weeks')).toBeOnTheScreen();
  expect(screen.getByLabelText(/^Estimated finish: In about \d+ years/)).toBeOnTheScreen();
  await tap('Juz 4, finished');
  await sees('Marked as finished on Friday 18 December.');
  await sees('Last heard on Tuesday 22 December.');
});

test('the list can be searched, and a student of another class does not open', async () => {
  await tap('Students', 'tab');
  await find('Aisha Example, Not set up yet');
  await fireEvent.changeText(screen.getByLabelText('Search for a student'), 'yus');
  expect(screen.queryByRole('button', { name: /^Aisha/ })).toBeNull();
  await find('Yusuf Example, Juz 5');
  await renderRouter('./src/app', { initialUrl: '/staff/students/idris' });
  await sees('This student is not in your class.');
  expect(server.getDetails).not.toHaveBeenCalled();
});

test('a load that fails offers to try again', async () => {
  server.getStudents.mockRejectedValueOnce(failsOnce).mockRejectedValueOnce(failsOnce);
  await tap('Students', 'tab');
  expect(await screen.findByText(/Could not load the students/, undefined, { timeout: 4000 })).toBeOnTheScreen();
  await tap('Try again');
  await find('Aisha Example, Not set up yet');
});

test('practice students and real ones are never on the same screen', async () => {
  await sees(/These are practice students/);
  await find(/^Yusuf Ahmed/);
  expect(screen.queryByText(/Example$/)).toBeNull();
  expect(screen.queryByRole('button', { name: /attendance/i })).toBeNull();
});
