// The admin's daily summary, in the real routes, with the server made up.
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import '../../../jest.app';

import * as absences from '@/features/absences/api';
import * as attendance from '@/features/attendance/api';
import type { AttendanceStatus } from '@/features/attendance/status';
import * as auth from '@/features/auth/api';
import * as grades from '@/features/grades/api';
import * as lessons from '@/features/recitations/api';
import type { Student } from '@/features/recitations/types';
import * as students from '@/features/students/api';
import * as warnings from '@/features/warnings/api';
import { queryClient } from '@/lib/query';

import * as api from './api';
import type { Today } from './types';

jest.mock('@/features/absences/api');
jest.mock('@/features/attendance/api');
jest.mock('@/features/auth/api');
jest.mock('@/features/grades/api');
jest.mock('@/features/recitations/api');
jest.mock('@/features/students/api');
jest.mock('@/features/warnings/api');
jest.mock('./api');

const server = jest.mocked(api);
const CLASSES = [{ id: 'class-1', name: 'Class 1' }, { id: 'class-2', name: 'Class 2' }];
const MORNING: Today = {
  classes: [
    { class_id: 'class-1', class: 'Class 1', teachers: ['Ustadh Kareem'], no_attendance: 0, no_lesson: [] },
    { class_id: 'class-2', class: 'Class 2', teachers: ['Ustadha Maryam'], no_attendance: 2, no_lesson: ['Hafsa Example', 'Idris Example'] },
  ],
  school_break: null,
};
const CLASS_2 = 'Class 2, Ustadha Maryam. Attendance missing for 2 students. No lesson yet: Hafsa Example and Idris Example';
let status: Record<string, AttendanceStatus>;

const find = (name: string | RegExp, role = 'button') => waitFor(() => screen.getAllByRole(role, { name }).at(-1)!);
const tap = async (name: string | RegExp, role = 'button') => fireEvent.press(await find(name, role));
const sees = async (text: string | RegExp) => waitFor(() => expect(screen.getAllByText(text).length).toBeGreaterThan(0));
const open = (address = '/staff/summary') => renderRouter('./src/app', { initialUrl: address });

const PEOPLE = [['Yusuf', 'class-1'], ['Hafsa', 'class-2'], ['Idris', 'class-2']].map(([name, class_id]) => ({ id: name.toLowerCase(), full_name: `${name} Example`, class_id }));

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-30T17:00:00Z'), advanceTimers: true });
  jest.clearAllMocks();
  queryClient.clear();
  status = { yusuf: 'absent' };
  jest.mocked(auth.isConnectedToDatabase).mockReturnValue(true);
  jest.mocked(auth.onUserChange).mockReturnValue(() => {});
  jest.mocked(auth.getUserId).mockResolvedValue('me');
  jest.mocked(auth.getMe).mockResolvedValue({ fullName: 'Salma Example', email: null, staffName: 'Ustadha Salma', isAdmin: true, isParent: false });
  jest.mocked(grades.getLowGrades).mockResolvedValue([]);
  jest.mocked(warnings.getWarnings).mockResolvedValue([]);
  jest.mocked(students.getSchool).mockResolvedValue({ time_zone: 'America/New_York', school_days: [1, 2, 3, 4, 6], study_days_per_year: 200, classes: CLASSES });
  jest.mocked(students.getStudents).mockImplementation(async () =>
    PEOPLE.map((one) => ({ ...one, current_juz: 5, attendance: status[one.id] ?? null, alert: status[one.id] === 'absent' ? { state: 'not_reached' } : null })),
  );
  jest.mocked(lessons.getClassDay).mockImplementation(async ({ classId }) =>
    PEOPLE.filter(({ class_id }) => class_id === classId).map(({ id, full_name }): Student => ({
      ...{ id, full_name, lines_per_page: null, surah_order: 'forward', finished_juz: [], recitations: [], next: [], heard: [], last_para: null, alert: null, comes: 'now', starts_at: '08:00:00', reported: false },
      current_juz: 5,
      attendance: status[id] ?? null,
    })),
  );
  jest.mocked(attendance.getRoll).mockImplementation(async (classId) =>
    PEOPLE.filter(({ class_id }) => class_id === classId).map(({ id, full_name }) => ({ id, full_name, comes: 'now', starts_at: '08:00:00', status: status[id] ?? null, arrived_at: null, reported: null })),
  );
  jest.mocked(attendance.saveAttendance).mockImplementation(async (_day, { marked }) => {
    for (const one of marked) status[one.id] = one.status;
  });
  jest.mocked(absences.getSchoolReports).mockResolvedValue([]);
  server.getToday.mockResolvedValue(MORNING);
});
afterEach(() => jest.useRealTimers());

test('an admin sees what is still to enter, and a tap opens that class, every time', async () => {
  await open('/staff/record');
  await tap('Summary', 'tab');
  await sees('Wednesday 30 December');
  await find(CLASS_2);
  expect(screen.queryByRole('button', { name: /^Class 1, Ustadh/ })).toBeNull(); // it is done
  await tap(CLASS_2);
  await find(/^Hafsa Example, sabaq/);
  await tap('Class 1'); // another class, by hand
  await find(/^Yusuf Example/);
  await tap('Summary', 'tab');
  await tap(CLASS_2);
  await find(/^Hafsa Example, sabaq/);
});

test('who is not here is corrected from the summary, which then shows', async () => {
  await open();
  await sees('Absent. Not reached, please call (Class 1)');
  await tap('Correct attendance, Class 1');
  await tap('Yusuf Example, Absent');
  await tap('Save attendance');
  await find('Summary', 'header');
  await sees('Excused (Class 1)');
});

test('it follows what teachers save, without a touch', async () => {
  await open();
  await find(CLASS_2);
  server.getToday.mockResolvedValue({ ...MORNING, classes: [MORNING.classes[0]] });
  await act(() => jest.advanceTimersByTimeAsync(61_000));
  await sees('Attendance and lessons are entered for every class.');
});

test('on a day without school nobody has anything to enter, and the rest still shows', async () => {
  server.getToday.mockResolvedValue({ classes: [], school_break: 'Winter break' });
  jest.mocked(warnings.getWarnings).mockResolvedValue([{ student_id: 'hafsa', last_sabaq: null, no_sabaq: 9, unheard: [], fails: [] }]);
  await open();
  await sees('No school today: Winter break.');
  await find('Hafsa Example, No sabaq yet for 9 school days');
  expect(screen.queryByText('Still to enter')).toBeNull();
});

test('a part that does not load says so, and the others show', async () => {
  const lost = new Error('no connection');
  server.getToday.mockRejectedValueOnce(lost).mockRejectedValueOnce(lost);
  await open();
  await find(/^Yusuf Example, Absent/);
  expect(await screen.findByText(/^Could not load what is still to enter\./, undefined, { timeout: 4000 })).toBeOnTheScreen();
  await tap('Try again');
  await find(CLASS_2);
});
