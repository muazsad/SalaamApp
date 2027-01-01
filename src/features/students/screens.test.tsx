// Goes through Students and Attendance the way a teacher does, in the real routes, with the server
// made up. It counts the taps for each "Done when" of Phase 3.
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import '../../../jest.app';

import * as attendance from '@/features/attendance/api';
import type { RollRow } from '@/features/attendance/status';
import * as auth from '@/features/auth/api';
import * as children from '@/features/children/api';
import * as lessons from '@/features/recitations/api';
import type { Student } from '@/features/recitations/types';
import { queryClient } from '@/lib/query';

import * as api from './api';
import type { ListedStudent, StudentDetails } from './types';

jest.mock('@/features/auth/api');
jest.mock('@/features/attendance/api');
jest.mock('@/features/children/api');
jest.mock('@/features/grades/api');
jest.mock('./api');
jest.mock('@/features/recitations/api');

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
  attendance: [{ day: '2026-12-29', status: 'present', arrived_at: null }],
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
  roll = NAMES.map((name) => ({ id: name.toLowerCase(), full_name: `${name} Example`, status: null, arrived_at: null, comes: 'now', starts_at: '08:00:00', reported: null }));
  details = { yusuf: KNOWN };
  jest.mocked(auth.isConnectedToDatabase).mockReturnValue(true);
  jest.mocked(auth.onUserChange).mockReturnValue(() => {});
  jest.mocked(auth.getUserId).mockResolvedValue('teacher');
  jest.mocked(auth.getMe).mockResolvedValue({ fullName: 'Kareem Example', email: null, staffName: 'Ustadh Kareem', isAdmin: false, isParent: false });
  jest.mocked(children.getLastHeard).mockResolvedValue('2026-12-22');
  jest.mocked(attendance.getRoll).mockImplementation(async (_class, day) => roll.map((row) => ({ ...row, status: day === TODAY ? row.status : null })));
  jest.mocked(attendance.saveAttendance).mockImplementation(async (day, { assumedPresent, assumedAway, marked }) => {
    if (day !== TODAY) return;
    roll = roll.map((row) => {
      const mark = marked.find(({ id }) => id === row.id);
      return { ...row, status: mark?.status ?? row.status ?? (assumedPresent.includes(row.id) ? 'present' : (assumedAway.find(({ id }) => id === row.id)?.status ?? null)), arrived_at: mark ? (mark.arrived_at ?? null) : row.arrived_at };
    });
  });
  server.getSchool.mockResolvedValue({ time_zone: 'America/New_York', school_days: [1, 2, 3, 4, 6], study_days_per_year: 200, classes: [{ id: 'class-1', name: 'Class 1' }] });
  server.getStudents.mockImplementation(async () =>
    roll.map(({ id, full_name, status }): ListedStudent => ({ id, full_name, class_id: 'class-1', current_juz: details[id]?.setup?.current_juz ?? null, attendance: status, alert: status === 'absent' ? { state: 'told' } : null })),
  );
  jest.mocked(lessons.getClassDay).mockImplementation(async ({ day }) =>
    roll.map(({ id, full_name, status, comes, starts_at, reported }): Student => ({
      ...{ id, full_name, lines_per_page: null, surah_order: 'forward', finished_juz: [], recitations: [], next: [], heard: [], last_para: null, alert: null },
      ...{ comes, starts_at, reported: reported !== null },
      current_juz: details[id]?.setup?.current_juz ?? null,
      attendance: day === TODAY ? status : null,
    })),
  );
  server.getDetails.mockImplementation(async (id) => details[id] ?? NEW);
  server.getWeek.mockImplementation(async (id, from) => ({
    lessons:
      id === 'yusuf' && from === '2026-12-21'
        ? [{ id: 'sabaq', day: '2026-12-22', kind: 'sabaq', slot: 1, start_surah: 4, start_ayah: 75, end_surah: 4, end_ayah: 76, lines: 7, mistakes: 2, result: 'mistakes', note: 'Again at home.', teacher: 'Ustadh Kareem' }]
        : [],
    attendance: id === 'yusuf' && from === '2026-12-21' ? [{ day: '2026-12-26', status: 'absent', arrived_at: null }] : [],
  }));
  server.saveSetup.mockImplementation(async (id, day, { setup, changes, finished }) => {
    const before = details[id] ?? NEW;
    const now = before.setup ? { ...before.setup, ...changes } : setup;
    details[id] = { ...before, setup: now, finished: [...before.finished, ...finished.map((juz) => ({ juz, finished_on: day }))] };
  });
  await renderRouter('./src/app', { initialUrl: '/' });
  await find("Today's class", 'header');
  taps = 0;
});
afterEach(() => jest.useRealTimers());

test('attendance for ten students takes three taps, and one to three more for each who is not present', async () => {
  await sees('Class 1');
  await tap('Take attendance');
  await tap('Ibrahim Example, Present');
  await tap('Aisha Example, Present');
  await tap('Aisha Example, Late');
  await sees(/9 of 10 here/);
  await tap('Save attendance');
  await find('Class 1: 9 of 10 here');
  expect(taps).toBe(5);
  expect(attendance.saveAttendance).toHaveBeenCalledTimes(1);
  expect(jest.mocked(attendance.saveAttendance).mock.calls[0]).toEqual([
    TODAY,
    {
      assumedPresent: ['dawud', 'hafsa', 'ismail', 'musa', 'ruqayya', 'sumayya', 'yusuf', 'zaynab'],
      assumedAway: [],
      marked: [{ id: 'aisha', status: 'absent' }, { id: 'ibrahim', status: 'late', arrived_at: '12:00:00' }],
    },
  ]);
});

test('the time a late student arrived is the time of the tap, and can be corrected', async () => {
  await tap('Take attendance');
  await tap('Musa Example, Present');
  await tap('Arrived at 12:00 pm');
  await find('When did Musa Example arrive?', 'header');
  for (let hour = 0; hour < 4; hour++) await tap('Hour, one less');
  await tap('Minutes, 00, type a number');
  await fireEvent.changeText(await screen.findByLabelText('Minutes'), '25');
  await tap('Done');
  await tap('Arrived at 8:25 am');
  await tap('Save attendance');
  await sees('Class 1: 10 of 10 here');
  expect(jest.mocked(attendance.saveAttendance).mock.calls[0][1].marked).toEqual([{ id: 'musa', status: 'late', arrived_at: '08:25:00' }]);

  await tap('Class 1: 10 of 10 here');
  expect(await find('Saved')).toBeDisabled();
  await tap('Arrived at 8:25 am');
  await tap('The time is not known');
  await find('Add the time');
  await tap('Save attendance');
  await waitFor(() => expect(attendance.saveAttendance).toHaveBeenCalledTimes(2));
  expect(jest.mocked(attendance.saveAttendance).mock.calls[1][1]).toEqual({ assumedPresent: [], assumedAway: [], marked: [{ id: 'musa', status: 'late', arrived_at: null }] });
});

test('a student cannot arrive at a time that has not come yet', async () => {
  await tap('Take attendance');
  await tap('Musa Example, Present');
  await tap('Arrived at 12:00 pm');
  await tap('Hour, one more');
  expect(await find('That time has not come yet')).toBeDisabled();
  await tap('Hour, one less');
  expect(await find('Arrived at 12:00 pm')).toBeEnabled();
});

test('on an earlier day nobody knows the time, so it starts at the start of the day', async () => {
  await tap('Take attendance');
  await tap('Wednesday 30 December, choose another day');
  await tap('Tuesday 29 December');
  await tap('Musa Example, Present');
  await tap('Add the time');
  await tap('Arrived at 8:00 am');
  await tap('Save attendance');
  await waitFor(() => expect(attendance.saveAttendance).toHaveBeenCalledWith('2026-12-29', expect.objectContaining({ marked: [{ id: 'musa', status: 'late', arrived_at: '08:00:00' }] })));
});

test('the student page says how often the student was late', async () => {
  details.yusuf = { ...KNOWN, attendance: [{ day: '2026-12-29', status: 'late', arrived_at: '08:25:00' }, { day: '2026-12-28', status: 'present', arrived_at: null }] };
  await tap('Students', 'tab');
  await tap('Yusuf Example, Juz 5');
  await sees('Of 2 days: 1 on time, 1 late');
  await sees('Tuesday 29 December, arrived at 8:25 am');
});

test('a student page that was still loading during a save loads again when it is opened', async () => {
  const before = details.yusuf;
  let arrives = () => {};
  server.getDetails.mockImplementationOnce(() => new Promise((resolve) => (arrives = () => resolve(before))));
  await tap('Students', 'tab');
  await tap('Yusuf Example, Juz 5');
  await waitFor(() => expect(server.getDetails).toHaveBeenCalledTimes(1));
  await tap('Back');
  await tap('Record', 'tab');
  await tap('Take attendance');
  await tap('Save attendance');
  await sees('Class 1: 10 of 10 here');
  details.yusuf = { ...KNOWN, attendance: [{ day: TODAY, status: 'present', arrived_at: null }, ...KNOWN.attendance] };
  await act(async () => arrives()); // what was true before the save

  await tap('Students', 'tab');
  await tap('Yusuf Example, Juz 5');
  await sees('Of 2 days: 2 on time');
});

test('a student who comes later stands apart, and is not saved as present', async () => {
  roll = roll.map((row) => (row.id === 'musa' ? { ...row, comes: 'later', starts_at: '11:00:00' } : row.id === 'yusuf' ? { ...row, comes: 'not_today' } : row));
  await act(() => queryClient.invalidateQueries());
  await sees('Coming at 11:00 am (1)');
  await sees('No class on this day (1)');
  await tap('Take attendance');
  await sees(/8 of 8 here/);
  await tap('Yusuf Example, Not marked'); // came all the same
  await tap('Musa Example, Not marked');
  for (const word of ['Present', 'Late', 'Absent', 'Excused']) await tap(`Musa Example, ${word}`);
  await find('Musa Example, Not marked');
  await sees(/9 of 9 here/);
  await tap('Save attendance');
  await sees('Class 1: 9 of 9 here');
  expect(jest.mocked(attendance.saveAttendance).mock.calls[0][1]).toEqual({
    assumedPresent: ['aisha', 'dawud', 'hafsa', 'ibrahim', 'ismail', 'ruqayya', 'sumayya', 'zaynab'],
    assumedAway: [],
    marked: [{ id: 'yusuf', status: 'present' }],
  });
  await sees('Coming at 11:00 am (1)');
  expect(screen.queryByText('No class on this day (1)')).toBeNull();

  roll = roll.map((row) => ({ ...row, comes: 'now' })); // half an hour before they start
  await act(() => queryClient.invalidateQueries());
  await tap('Take attendance');
  await find('Musa Example, Present');
});

test('a student whose parents reported an absence starts as away, with the reason', async () => {
  const reports: Record<string, RollRow['reported']> = { musa: { status: 'waiting', reason: 'Fever' }, yusuf: { status: 'excused', reason: 'Travel' } };
  roll = roll.map((row) => ({ ...row, reported: reports[row.id] ?? null }));
  await act(() => queryClient.invalidateQueries());
  await sees('Reported absent (2)');
  await tap('Take attendance');
  await sees(/Everyone else starts as present/);
  await sees(/8 of 10 here/);
  await find('Yusuf Example, Excused');
  await sees('Reported by a parent: Travel');
  await sees('Reported by a parent: Fever');
  await tap('Save attendance');
  await sees('Class 1: 8 of 10 here');
  expect(screen.queryByText('Reported absent (2)')).toBeNull();
  expect(jest.mocked(attendance.saveAttendance).mock.calls[0][1]).toMatchObject({
    assumedAway: [{ id: 'musa', status: 'absent' }, { id: 'yusuf', status: 'excused' }],
    marked: [],
  });
});

test('a report that comes in while the list is open shows by itself, and leaves the taps alone', async () => {
  await tap('Take attendance');
  await tap('Musa Example, Present');
  await tap('Musa Example, Late');
  await tap('Musa Example, Absent');
  await tap('Musa Example, Excused'); // all the way round: here
  await tap('Aisha Example, Present');
  const fever = { status: 'waiting', reason: 'Fever' } as const;
  roll = roll.map((row) => (['yusuf', 'aisha'].includes(row.id) ? { ...row, reported: fever } : row));
  await act(() => jest.advanceTimersByTimeAsync(61_000));
  await find('Yusuf Example, Absent');
  await find('Aisha Example, Late'); // as it was tapped
  await tap('Save attendance');
  await waitFor(() => expect(attendance.saveAttendance).toHaveBeenCalledTimes(1));
  expect(jest.mocked(attendance.saveAttendance).mock.calls[0][1]).toMatchObject({ assumedAway: [{ id: 'yusuf', status: 'absent' }], marked: [{ id: 'aisha', status: 'late' }] });
});

test('attendance can be corrected, and only the change is sent', async () => {
  roll = roll.map((row) => ({ ...row, status: row.id === 'aisha' ? 'absent' : 'present' }));
  await act(() => queryClient.invalidateQueries());
  await tap('Class 1: 9 of 10 here');
  expect(await find('Saved')).toBeDisabled();
  await tap('Aisha Example, Absent');
  await tap('Save attendance');
  await find('Aisha Example, open the student page');
  await sees('Excused');
  expect(jest.mocked(attendance.saveAttendance).mock.calls[0][1]).toEqual({ assumedPresent: [], assumedAway: [], marked: [{ id: 'aisha', status: 'excused' }] });
});

test('attendance that could not be saved stays on the screen, and Retry sends it', async () => {
  await tap('Take attendance');
  await tap('Musa Example, Present');
  jest.mocked(attendance.saveAttendance).mockRejectedValueOnce(failsOnce);
  await tap('Save attendance');
  await sees('Not saved. Check the connection and try again.');
  await find('Musa Example, Late');
  await tap('Retry');
  await sees('Class 1: 10 of 10 here');
});

test('an absence that is taken back after its answer was lost is sent as present', async () => {
  const save = jest.mocked(attendance.saveAttendance);
  const arrives = save.getMockImplementation()!;
  await tap('Take attendance');
  await tap('Musa Example, Present');
  await tap('Musa Example, Late');
  save.mockImplementationOnce(async (...sent) => {
    await arrives(...sent);
    throw failsOnce;
  });
  jest.mocked(attendance.getRoll).mockRejectedValueOnce(failsOnce); // and the list could not load again
  await tap('Save attendance');
  await sees('Not saved. Check the connection and try again.');
  await tap('Musa Example, Absent');
  await tap('Musa Example, Excused');
  await tap('Save attendance');
  await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
  expect(save.mock.calls[1][1].marked).toEqual([{ id: 'musa', status: 'present' }]);
  await sees('Class 1: 10 of 10 here');
});

test('attendance whose answer was lost turns out to be saved', async () => {
  const save = jest.mocked(attendance.saveAttendance);
  const arrives = save.getMockImplementation()!;
  await tap('Take attendance');
  await tap('Musa Example, Present');
  save.mockImplementationOnce(async (...sent) => {
    await arrives(...sent);
    throw failsOnce;
  });
  await tap('Save attendance');
  expect(await find('Saved')).toBeDisabled();
  expect(screen.queryByText('Not saved. Check the connection and try again.')).toBeNull();
});

test('leaving marked attendance asks first, and marks never move to another day', async () => {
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

test('attendance opens on the day of the class list', async () => {
  await tap('Wednesday 30 December, choose another day');
  await tap('Monday 28 December');
  await tap('Take attendance');
  await find('Hafsa Example, Present');
  expect(jest.mocked(attendance.getRoll).mock.calls.at(-1)).toEqual(['class-1', '2026-12-28']);
  await tap('Back');
  await find('Earlier class', 'header');
});

test('an absence can also be corrected under Students, where a message about it leads', async () => {
  await tap('Students', 'tab');
  await find('Aisha Example, Not set up yet');
  expect(screen.queryByRole('button', { name: /attendance/i })).toBeNull(); // everyone is here
  roll = roll.map((row) => ({ ...row, status: row.id === 'aisha' ? 'absent' : 'present' }));
  await act(() => queryClient.invalidateQueries());
  await tap('Correct attendance');
  await tap('Back');
  await find('Not here today', 'header');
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
    changes: { lines_per_page: 13, current_juz: 5 },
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

test('a first set-up whose answer was lost turns out to be saved', async () => {
  await tap('Students', 'tab');
  await tap('Hafsa Example, Not set up yet');
  await tap('15 lines');
  await tap('Current juz 2');
  const arrives = server.saveSetup.getMockImplementation()!;
  server.saveSetup.mockImplementationOnce(async (...sent) => {
    await arrives(...sent);
    throw failsOnce;
  });
  await tap('Save the set-up');
  await sees('15 lines a page');
  await tap('Change the set-up');
  expect(screen.queryByText('Not saved. Check the connection and try again.')).toBeNull();
  await tap('Cancel'); // without a question
  await tap('Back');
  await find('Hafsa Example, Juz 2');
});

test('a set-up that is taken back after its answer was lost is sent as it was', async () => {
  await tap('Students', 'tab');
  await tap('Yusuf Example, Juz 5');
  await tap('Change the set-up');
  await tap('16 lines');
  await tap('Finished juz 3');
  server.saveSetup.mockRejectedValueOnce(failsOnce);
  await tap('Save the set-up');
  await sees('Not saved. Check the connection and try again.');
  await tap('15 lines');
  await tap('Finished juz 3');
  await tap('Retry');
  await waitFor(() => expect(server.saveSetup).toHaveBeenLastCalledWith('yusuf', TODAY, { setup: null, changes: { lines_per_page: 15 }, finished: [], notFinished: [3] }));
});

test('a set-up that was opened before the student moved on does not take them back', async () => {
  await tap('Students', 'tab');
  await tap('Yusuf Example, Juz 5');
  await tap('Change the set-up');
  await tap('16 lines');
  details.yusuf = { ...KNOWN, setup: { ...KNOWN.setup!, current_juz: 6 } }; // another teacher finished juz 5 in a lesson
  await tap('Save the set-up');
  await sees('16 lines a page, Taj Company');
  expect(details.yusuf.setup).toEqual({ ...KNOWN.setup, lines_per_page: 16, current_juz: 6 });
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
