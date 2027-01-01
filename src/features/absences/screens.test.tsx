// A parent reports an absence and an admin answers, in the real routes, with the server made up.
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import '../../../jest.app';

import * as announcements from '@/features/announcements/api';
import type { AttendanceStatus } from '@/features/attendance/status';
import * as auth from '@/features/auth/api';
import * as children from '@/features/children/api';
import * as grades from '@/features/grades/api';
import * as students from '@/features/students/api';
import * as summary from '@/features/summary/api';
import * as warnings from '@/features/warnings/api';
import { queryClient } from '@/lib/query';

import * as api from './api';
import { AlreadyDecided, AlreadyReported, TakenBack } from './problems';
import type { SchoolReport } from './types';

jest.mock('./api');
jest.mock('@/features/announcements/api');
jest.mock('@/features/auth/api');
jest.mock('@/features/children/api');
jest.mock('@/features/grades/api');
jest.mock('@/features/students/api');
jest.mock('@/features/summary/api');
jest.mock('@/features/warnings/api');

const server = jest.mocked(api);
const TODAY = '2026-12-30';
const noConnection = new Error('no connection');
const report = (more: Partial<SchoolReport> = {}): SchoolReport => ({
  id: 'fever', student_id: 'yusuf', first_day: TODAY, last_day: TODAY, reason: 'Fever', status: 'waiting', reported_by: 'Amina Example', ...more,
});
let reports: SchoolReport[];
let marked: AttendanceStatus | null;

const find = (name: string | RegExp, role = 'button') => waitFor(() => screen.getAllByRole(role, { name }).at(-1)!);
const tap = async (name: string | RegExp, role = 'button') => fireEvent.press(await find(name, role));
const sees = async (text: string | RegExp) => waitFor(() => expect(screen.getAllByText(text).length).toBeGreaterThan(0));
const gone = (text: string | RegExp) => waitFor(() => expect(screen.queryByText(text)).toBeNull());
const type = async (text: string) => fireEvent.changeText(await screen.findByLabelText('Reason'), text);

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-30T17:00:00Z'), advanceTimers: true });
  jest.clearAllMocks();
  queryClient.clear();
  reports = [];
  marked = null;
  jest.mocked(auth.isConnectedToDatabase).mockReturnValue(true);
  jest.mocked(auth.onUserChange).mockReturnValue(() => {});
  jest.mocked(auth.getUserId).mockResolvedValue('me');
  jest.mocked(announcements.getAnnouncements).mockResolvedValue([]);
  server.getReports.mockImplementation(async () => reports);
  server.getSchoolReports.mockImplementation(async () => reports);
  server.reportAbsence.mockImplementation(async (id, student_id, row) => void (reports = [...reports.filter((one) => one.id !== id), report({ id, student_id, ...row })]));
  server.takeBackAbsence.mockImplementation(async (id) => void (reports = reports.filter((one) => one.id !== id)));
  server.decideAbsence.mockImplementation(async (id, _seen, status) => void (reports = reports.map((one) => (one.id === id ? { ...one, status } : one))));
});
afterEach(() => jest.useRealTimers());

describe('a parent', () => {
  const open = async (left_on: string | null = null) => {
    jest.mocked(auth.getMe).mockResolvedValue({ fullName: 'Amina Example', email: null, staffName: null, isAdmin: false, isParent: true });
    jest.mocked(children.getParentHome).mockResolvedValue({
      time_zone: 'America/New_York', school_days: [1, 2, 3, 4, 6], children: [{ id: 'yusuf', full_name: 'Yusuf Example', left_on, latest: null }],
    });
    jest.mocked(children.getWeek).mockResolvedValue({ lessons: [], attendance: [] });
    jest.mocked(children.getNext).mockResolvedValue([]);
    await renderRouter('./src/app', { initialUrl: '/parent/record' });
  };

  test('a child who is ill today takes the reason and one tap, and it can be taken back', async () => {
    await open();
    await tap('Report an absence');
    expect(await find('Write the reason')).toBeDisabled();
    await type('  Fever ');
    await tap('Send to the school');
    await sees('The school has not answered yet.');
    await sees('Today');
    expect(server.reportAbsence).toHaveBeenCalledWith(expect.any(String), 'yusuf', { first_day: TODAY, last_day: TODAY, reason: 'Fever' });
    await tap('Take it back');
    await tap('Keep the report');
    expect(server.takeBackAbsence).not.toHaveBeenCalled();
    await tap('Take it back');
    await sees('Take this report back?');
    await tap('Take it back');
    await gone('Reported absences');
  });

  test('a later first day takes the last day along', async () => {
    await open();
    await tap('Report an absence');
    await type('Travel');
    const today = await screen.findAllByRole('button', { name: 'Wednesday 30 December' });
    await fireEvent.press(today.at(-2)!); // the first day, above the last one
    await sees('First day of the absence');
    await tap('The month after');
    expect(await find('The month before')).toBeEnabled();
    await tap('Monday 4 January 2027');
    await waitFor(() => expect(screen.getAllByRole('button', { name: /^Monday 4 January/ })).toHaveLength(2)); // both days
    await tap(/^Monday 4 January/); // the last one
    await tap('Tuesday 5 January 2027');
    await tap('Send to the school');
    await waitFor(() => expect(server.reportAbsence).toHaveBeenCalledWith(expect.any(String), 'yusuf', { first_day: '2027-01-04', last_day: '2027-01-05', reason: 'Travel' }));
  });

  test('without a connection nothing typed is lost, and it is the same report again', async () => {
    server.reportAbsence.mockRejectedValueOnce(noConnection);
    await open();
    await tap('Report an absence');
    await type('Fever');
    await tap('Send to the school');
    await sees('Not sent. Check the connection and try again.');
    await tap('Close');
    await tap('Report an absence');
    expect(await screen.findByLabelText('Reason')).toHaveProp('value', 'Fever');
    await tap('Send to the school');
    await sees('The school has not answered yet.');
    const [[first], [second]] = server.reportAbsence.mock.calls;
    expect(second).toBe(first);
    await tap('Report an absence');
    expect(await screen.findByLabelText('Reason')).toHaveProp('value', '');
  });

  test('when only the answer got lost, the next report is a new one', async () => {
    server.reportAbsence.mockImplementationOnce(async (id, student_id, row) => {
      reports = [report({ id, student_id, ...row })];
      throw noConnection;
    });
    await open();
    await tap('Report an absence');
    await type('Fever');
    await tap('Send to the school');
    await sees('Not sent. Check the connection and try again.');
    await sees('The school has not answered yet.'); // it has arrived
    await tap('Close');
    await tap('Report an absence');
    expect(await screen.findByLabelText('Reason')).toHaveProp('value', '');
  });

  test('is told when the other parent was first, and when the school has decided meanwhile', async () => {
    server.reportAbsence.mockRejectedValueOnce(new AlreadyReported());
    await open();
    await tap('Report an absence');
    await type('Fever');
    await tap('Send to the school');
    await sees('Not sent. An absence is already reported for one of these days.');
    await tap('Close');

    reports = [report()];
    await queryClient.invalidateQueries();
    server.takeBackAbsence.mockRejectedValueOnce(new AlreadyDecided());
    await tap('Take it back');
    await sees('Take this report back?');
    reports = [report({ status: 'excused' })];
    await tap('Take it back');
    await sees('Not taken back. The school has decided already. Please ask the school.');
    await sees('Excused.');
    expect(screen.queryByRole('button', { name: 'Take it back' })).toBeNull();
  });

  test('sees the decision within a minute, without leaving the page', async () => {
    reports = [report()];
    await open();
    await sees('The school has not answered yet.');
    reports = [report({ status: 'not_excused' })];
    await act(async () => jest.advanceTimersByTimeAsync(60_000));
    await sees('Not excused.');
    await gone('The school has not answered yet.');
  });

  test('a child who has left the school cannot be reported', async () => {
    await open('2026-12-01');
    await sees('Daily record');
    await waitFor(() => expect(children.getWeek).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Report an absence' })).toBeNull();
    expect(server.getReports).not.toHaveBeenCalled();
  });
});

describe('an admin', () => {
  const open = async () => {
    jest.mocked(auth.getMe).mockResolvedValue({ fullName: 'Salma Example', email: null, staffName: 'Ustadha Salma', isAdmin: true, isParent: false });
    jest.mocked(grades.getLowGrades).mockResolvedValue([]);
    jest.mocked(warnings.getWarnings).mockResolvedValue([]);
    jest.mocked(summary.getToday).mockResolvedValue({ classes: [], school_break: null });
    jest.mocked(students.getSchool).mockResolvedValue({ time_zone: 'America/New_York', school_days: [1, 2, 3, 4, 6], study_days_per_year: 200, classes: [{ id: 'class-1', name: 'Class 1' }] });
    jest.mocked(students.getStudents).mockImplementation(async () =>
      ['Yusuf', 'Hafsa'].map((name) => ({ id: name.toLowerCase(), full_name: `${name} Example`, class_id: 'class-1', current_juz: 5, attendance: name === 'Yusuf' ? marked : null, alert: null })),
    );
    await renderRouter('./src/app', { initialUrl: '/staff/summary' });
  };

  test('sees the ones that wait first, and answers', async () => {
    marked = 'late';
    reports = [report({ id: 'trip', student_id: 'hafsa', status: 'excused', reason: 'Travel', last_day: '2027-01-02' }), report()];
    await open();
    await sees('Reported by parents');
    expect((await screen.findAllByRole('button', { name: /Example/ })).slice(0, 2).map((row) => String(row.props.accessibilityLabel))).toEqual([
      expect.stringMatching(/^Yusuf Example.*Today: Fever\. Waiting for your answer/),
      expect.stringMatching(/^Hafsa Example.*Travel\. Excused/),
    ]);
    await tap(/^Yusuf Example/);
    await sees('Reported by Amina Example');
    await sees('Marked as late today.');
    await tap('Excused');
    await find(/^Yusuf Example.*Fever\. Excused/);
    expect(server.decideAbsence).toHaveBeenCalledWith('fever', 'waiting', 'excused');

    await tap(/^Yusuf Example/); // and changes it
    expect(screen.queryByRole('button', { name: 'Change to excused' })).toBeNull();
    await tap('Change to not excused');
    await find(/^Yusuf Example.*Fever\. Not excused/);
    expect(server.decideAbsence).toHaveBeenLastCalledWith('fever', 'excused', 'not_excused');
  });

  test.each([
    [new AlreadyDecided(), 'Not saved. Another admin has just decided about this. Close this and look again.'],
    [new TakenBack(), 'Not saved. The parent has taken this report back.'],
    [noConnection, 'Not saved. Check the connection and try again.'],
  ])('is told why an answer was not saved: %s', async (problem, words) => {
    reports = [report()];
    server.decideAbsence.mockRejectedValueOnce(problem);
    await open();
    await tap(/^Yusuf Example/);
    await tap('Not excused');
    await sees(words);
  });

  test('sees nothing about reports when there are none', async () => {
    await open();
    await waitFor(() => expect(server.getSchoolReports).toHaveBeenCalled());
    expect(screen.queryByText('Reported by parents')).toBeNull();
  });
});
