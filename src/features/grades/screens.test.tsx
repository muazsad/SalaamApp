// Goes through School grades the way a teacher does, in the real routes, with the server made up. It counts
// the taps, and typing a number is one.
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import '../../../jest.app';

import * as auth from '@/features/auth/api';
import * as lessons from '@/features/recitations/api';
import { NotYourStudent } from '@/features/recitations/problems';
import * as students from '@/features/students/api';
import * as summary from '@/features/summary/api';
import * as warnings from '@/features/warnings/api';
import { queryClient } from '@/lib/query';

import * as api from './api';
import { NotTaken } from './problems';
import type { Course, Grade, Numbers } from './types';

jest.mock('@/features/auth/api');
jest.mock('@/features/recitations/api');
jest.mock('@/features/students/api');
jest.mock('@/features/summary/api');
jest.mock('@/features/warnings/api');
jest.mock('./api');

const TODAY = '2026-12-30';
const server = jest.mocked(api);
const NO_CONNECTION = new Error('no connection');
const NOT_SAVED = 'Not saved. Check the connection and try again.';
const EMPTY: Numbers = { grade: null, percent_complete: null, missing_work: null };

/** What the server holds for Yusuf: for each school class the grades by day. */
let school: Record<string, Record<string, Numbers>>;
let taps = 0;

function courses(): Course[] {
  return Object.entries(school).map(([name, days]) => {
    const grades = Object.entries(days).map(([day, numbers]): Grade => ({ id: `${name} ${day}`, day, ...numbers })).sort((a, b) => b.day.localeCompare(a.day));
    const known = (box: keyof Numbers) => grades.flatMap((one) => (one[box] === null ? [] : [{ day: one.day, value: one[box] }])).slice(0, 2);
    return { id: name.toLowerCase(), name, grades, known: { grade: known('grade'), percent_complete: known('percent_complete'), missing_work: known('missing_work') } };
  });
}
const put = (name: string, changes: Partial<Numbers>, day = TODAY) => {
  school[name] = { ...school[name], [day]: { ...EMPTY, ...school[name][day], ...changes } };
};

const find = (name: string | RegExp, role = 'button') => waitFor(() => screen.getAllByRole(role, { name }).at(-1)!);
async function tap(name: string | RegExp, role = 'button') {
  await fireEvent.press(await find(name, role));
  taps += 1;
}
async function type(label: string, text: string) {
  await fireEvent.changeText((await screen.findAllByLabelText(label)).at(-1)!, text);
  taps += 1;
}
const box = async (label: string) => (await screen.findAllByLabelText(label)).at(-1)!.props.value;
/** Waits until the boxes show this: grade, % complete and missing work. */
const boxes = (...texts: [string, string, string]) =>
  waitFor(async () => expect([await box('Grade'), await box('% complete'), await box('Missing work')]).toEqual(texts));
const sees = async (text: string | RegExp) => waitFor(() => expect(screen.getAllByText(text).length).toBeGreaterThan(0));
const open = (address: string) => renderRouter('./src/app', { initialUrl: address });

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-30T17:00:00Z'), advanceTimers: true });
  jest.clearAllMocks();
  queryClient.clear();
  taps = 0;
  school = {
    English: { '2026-12-22': { ...EMPTY, grade: 88 } },
    Math: { '2026-12-22': { grade: 78, percent_complete: 40, missing_work: 2 }, '2026-12-15': { ...EMPTY, grade: 65 } },
    Science: {},
  };
  jest.mocked(auth.isConnectedToDatabase).mockReturnValue(true);
  jest.mocked(auth.onUserChange).mockReturnValue(() => {});
  jest.mocked(auth.getUserId).mockResolvedValue('teacher');
  jest.mocked(auth.getMe).mockResolvedValue({ fullName: 'Kareem Example', email: null, staffName: 'Ustadh Kareem', isAdmin: false, isParent: false });
  jest.mocked(lessons.getClassDay).mockResolvedValue([]);
  jest.mocked(students.getSchool).mockResolvedValue({ time_zone: 'America/New_York', school_days: [1, 2, 3, 4, 6], study_days_per_year: 200, classes: [{ id: 'class-1', name: 'Class 1' }] });
  jest.mocked(students.getStudents).mockResolvedValue([{ id: 'yusuf', full_name: 'Yusuf Example', class_id: 'class-1', current_juz: 5, attendance: null, alert: null }]);
  jest.mocked(summary.getToday).mockResolvedValue({ classes: [], school_break: null });
  jest.mocked(warnings.getWarnings).mockResolvedValue([]);
  jest.mocked(students.getDetails).mockResolvedValue({ setup: null, finished: [], tests: [], booked: null, sabaqs: [], attendance: [] });
  jest.mocked(students.getWeek).mockResolvedValue({ lessons: [], attendance: [] });
  server.getCourses.mockImplementation(async (id) => (id === 'yusuf' ? courses() : []));
  server.getLowGrades.mockImplementation(async () =>
    courses().flatMap(({ id, name, known: { grade: [last] } }) => (last && last.value < 70 ? [{ student_id: 'yusuf', course_id: id, course: name, grade: last.value, day: last.day }] : [])),
  );
  server.saveGrade.mockImplementation(async ({ courseId, changes }) => put(Object.keys(school).find((name) => name.toLowerCase() === courseId)!, changes));
  server.deleteGrade.mockImplementation(async (_student, id) => {
    const [name, day] = id.split(' ');
    delete school[name][day];
  });
});
afterEach(() => jest.useRealTimers());

test('a first grade takes four taps, and every next class two, as in a lesson', async () => {
  await open('/staff/students');
  await tap(/^Yusuf Example/);
  await tap('English, last grade 88, Tuesday 22 December');
  await type('Grade', '90');
  await tap('Save');
  await sees('Saved: English 90');
  expect(taps).toBe(4);

  await find('English, recorded', 'tab');
  await sees('Last 78'); // math has opened by itself
  expect(await box('Grade')).toBe('');
  await type('Grade', '81,5');
  await tap('Save');
  await sees('Saved: Math 81.5');
  expect(taps).toBe(6);

  await type('Grade', '70');
  await tap('Save');
  // That was the last one, so this is the student page again, with everything ticked.
  await find('Science, last grade 70, Today, recorded today');
  await find('Math, last grade 81.5, Today, recorded today');
  expect(taps).toBe(8);
  expect(server.saveGrade.mock.calls.map(([input]) => input)).toEqual([
    { studentId: 'yusuf', courseId: 'english', changes: { grade: 90 } },
    { studentId: 'yusuf', courseId: 'math', changes: { grade: 81.5 } },
    { studentId: 'yusuf', courseId: 'science', changes: { grade: 70 } },
  ]);
});

test('the last numbers and the earlier grades show, with no word about the limit', async () => {
  await open('/staff/grades/yusuf?courseId=math');
  await sees('Last 78');
  await sees('Last 40');
  await sees('Last 2');
  await screen.findByLabelText('Tuesday 22 December, grade 78, 40% complete, 2 missing');
  await screen.findByLabelText('Tuesday 15 December, grade 65'); // under 70, and like any other
  expect(screen.queryByText(/70|low|under/i)).toBeNull();
  await tap('Science', 'tab');
  await waitFor(() => expect(screen.getAllByText('None before')).toHaveLength(3));
});

test('today\'s grade is corrected, a wrong number is emptied, and only what changed is sent', async () => {
  put('Math', { grade: 80, percent_complete: 44, missing_work: 12 });
  await open('/staff/grades/yusuf?courseId=math');
  await boxes('80', '44', '12');
  expect(await find('Saved')).toBeDisabled();
  await type('Missing work', '');
  await tap('Save');
  await sees('Saved: Math 80');
  expect(server.saveGrade.mock.calls[0][0].changes).toEqual({ missing_work: null });

  await tap('Math, recorded', 'tab');
  await type('Grade', '');
  await type('% complete', '');
  expect(await find('Enter a number, or delete this grade')).toBeDisabled();
});

test('today\'s grade is deleted after a question, and the earlier ones stay', async () => {
  put('Math', { grade: 80 });
  await open('/staff/grades/yusuf?courseId=math');
  await tap("Delete today's grade");
  await tap('Keep it');
  expect(server.deleteGrade).not.toHaveBeenCalled();
  await tap("Delete today's grade");
  await tap('Delete');
  await sees('Deleted: Math, today');
  expect(server.deleteGrade).toHaveBeenCalledWith('yusuf', 'Math 2026-12-30');
  expect(await box('Grade')).toBe('');
  await sees('Last 78');
});

test('what cannot be right is not sent', async () => {
  await open('/staff/grades/yusuf?courseId=math');
  expect(await find('Enter a grade')).toBeDisabled();
  await type('Grade', '850');
  expect(await find('Grade: 0 to 100')).toBeDisabled();
  await type('Grade', '85');
  await type('% complete', '4.5');
  expect(await find('% complete: 0 to 100, a whole number')).toBeDisabled();
});

test('a save that fails keeps everything, and Retry sends the same save', async () => {
  await open('/staff/grades/yusuf?courseId=math');
  server.saveGrade.mockRejectedValueOnce(NO_CONNECTION);
  await type('Grade', '85');
  await type('Missing work', '1');
  await tap('Save');
  await sees(NOT_SAVED);
  await boxes('85', '', '1');
  await tap('Retry');
  await sees('Saved: Math 85');
  const [first, again] = server.saveGrade.mock.calls;
  expect(again).toEqual(first);

  // Changed after it failed, it is another save.
  server.saveGrade.mockRejectedValueOnce(NO_CONNECTION);
  await type('Grade', '70');
  await tap('Save');
  await sees(NOT_SAVED);
  await type('Grade', '71');
  await tap('Retry');
  await waitFor(() => expect(server.saveGrade).toHaveBeenCalledTimes(4));
  const [, , third, fourth] = server.saveGrade.mock.calls;
  expect(fourth[1]).not.toBe(third[1]);
});

test('a save that the database refuses says why, and does not blame the connection', async () => {
  await open('/staff/grades/yusuf?courseId=math');
  await type('Grade', '85');
  server.saveGrade.mockRejectedValueOnce(new NotTaken('x'));
  await tap('Save');
  await sees(/does not take this school class any more/);
  server.saveGrade.mockRejectedValueOnce(new NotYourStudent('x'));
  await tap('Retry');
  await sees(/not in one of your classes any more/);
});

test('leaving with something entered asks first, also for another class', async () => {
  await open('/staff/students/yusuf');
  await tap(/^Math, last grade/);
  await type('Grade', '85');
  await tap('Science', 'tab');
  await tap('Keep editing');
  expect(await box('Grade')).toBe('85');
  await tap('Back');
  await tap('Leave');
  await find(/^Math, last grade 78/);
  expect(server.saveGrade).not.toHaveBeenCalled();
});

describe('someone else saves the same class while it is open', () => {
  const reload = () => act(async () => void (await queryClient.refetchQueries({ queryKey: ['student', 'yusuf', 'grades'] })));

  test('a form that was not touched shows it', async () => {
    await open('/staff/grades/yusuf?courseId=math');
    expect(await box('Grade')).toBe('');
    put('Math', { grade: 91 });
    await reload();
    await boxes('91', '', '');
    expect(await find('Saved')).toBeDisabled();
  });

  test('what was entered stays, the other boxes follow, and nothing of theirs is sent back', async () => {
    await open('/staff/grades/yusuf?courseId=math');
    await type('% complete', '45');
    put('Math', { grade: 91 });
    await reload();
    await boxes('91', '45', '');
    put('Math', { grade: 92 }); // and corrects it again, which this phone has not heard
    await tap('Save');
    await waitFor(() => expect(server.saveGrade).toHaveBeenCalled());
    expect(server.saveGrade.mock.calls[0][0].changes).toEqual({ percent_complete: 45 });
    expect(school.Math[TODAY]).toEqual({ grade: 92, percent_complete: 45, missing_work: null });
  });

  test('a save whose answer was lost turns out to be saved', async () => {
    await open('/staff/grades/yusuf?courseId=math');
    server.saveGrade.mockImplementationOnce(async ({ changes }) => {
      put('Math', changes);
      throw NO_CONNECTION;
    });
    await type('Grade', '85');
    await tap('Save');
    expect(await find('Saved')).toBeDisabled(); // the grades load again by themselves
    expect(screen.queryByText(NOT_SAVED)).toBeNull();
    put('Math', { grade: 90 }); // a colleague corrects it
    await act(() => queryClient.invalidateQueries());
    await boxes('90', '', '');
    expect(await find('Saved')).toBeDisabled();
    expect(screen.queryByText(NOT_SAVED)).toBeNull(); // it does not come back
    await tap('Science', 'tab'); // without a question
    await waitFor(() => expect(screen.getAllByText('None before')).toHaveLength(3));
  });
});

describe('a number that is taken back after its answer was lost', () => {
  const loseTheAnswer = () =>
    server.saveGrade.mockImplementationOnce(async ({ changes }) => {
      put('Math', changes);
      throw NO_CONNECTION;
    });

  test('is sent again as it was, also when nothing could load since', async () => {
    put('Math', { grade: 72 });
    await open('/staff/grades/yusuf?courseId=math');
    await boxes('72', '', '');
    loseTheAnswer();
    server.getCourses.mockRejectedValue(NO_CONNECTION);
    await type('Grade', '65');
    await tap('Save');
    await sees(NOT_SAVED);
    await type('Grade', '72');
    await tap('Back'); // not without a question, because the 65 may be saved
    await tap('Keep editing');
    await tap('Retry');
    await waitFor(() => expect(server.saveGrade).toHaveBeenCalledTimes(2));
    expect(server.saveGrade.mock.calls[1][0].changes).toEqual({ grade: 72 });
    expect(server.saveGrade.mock.calls[1][1]).not.toBe(server.saveGrade.mock.calls[0][1]);
    expect(school.Math[TODAY].grade).toBe(72);
  });

  test('can be deleted when it was the first of today', async () => {
    await open('/staff/grades/yusuf?courseId=math');
    loseTheAnswer();
    await type('Grade', '65');
    await tap('Save');
    await type('Grade', '');
    expect(await find('Enter a number, or delete this grade')).toBeDisabled();
    await tap("Delete today's grade");
    await tap('Delete');
    await sees('Deleted: Math, today');
    expect(school.Math[TODAY]).toBeUndefined();
  });
});

test('a deletion whose answer was lost turns out to be done', async () => {
  put('Math', { grade: 72 });
  await open('/staff/grades/yusuf?courseId=math');
  server.deleteGrade.mockImplementationOnce(async () => {
    delete school.Math[TODAY];
    throw NO_CONNECTION;
  });
  await tap("Delete today's grade");
  await tap('Delete');
  await boxes('', '', '');
  expect(screen.queryByText(/^Not deleted/)).toBeNull();
});

test('past midnight the form is for the new day, and what was entered stays', async () => {
  put('Math', { grade: 80 });
  jest.setSystemTime(new Date('2026-12-31T04:59:30Z')); // 11:59:30 pm at the school
  await open('/staff/grades/yusuf?courseId=math');
  expect(await box('Grade')).toBe('80');
  await type('% complete', '50');
  await act(async () => void jest.advanceTimersByTime(61_000));
  await boxes('', '50', '');
  await sees('Last 80');
});

test('a student of another class, and a class that is not taken', async () => {
  await open('/staff/grades/idris?courseId=math');
  await sees('This student is not in your class.');
  await open('/staff/grades/yusuf?courseId=chess');
  await sees('Yusuf Example does not take this school class.');
});

test('a load that fails offers to try again', async () => {
  server.getCourses.mockRejectedValueOnce(NO_CONNECTION).mockRejectedValueOnce(NO_CONNECTION);
  await open('/staff/grades/yusuf?courseId=math');
  expect(await screen.findByText(/^Could not load the grades\./, undefined, { timeout: 4000 })).toBeOnTheScreen();
  await tap('Try again');
  await sees('Last 78');
});

test('the student page says so when there are no school classes, and when the grades do not load', async () => {
  school = {};
  server.getCourses.mockRejectedValueOnce(NO_CONNECTION).mockRejectedValueOnce(NO_CONNECTION);
  await open('/staff/students/yusuf');
  expect(await screen.findByText(/^Could not load the grades\./, undefined, { timeout: 4000 })).toBeOnTheScreen();
  await tap('Try again');
  await sees('No school classes. An admin can add them under Manage.');
});

describe('grades under 70', () => {
  const asAdmin = () => jest.mocked(auth.getMe).mockResolvedValue({ fullName: 'Salma Example', email: null, staffName: 'Ustadha Salma', isAdmin: true, isParent: false });

  test('an admin sees them in the summary, and a better grade takes one away', async () => {
    asAdmin();
    put('Math', { grade: 65 }, '2026-12-29');
    put('Science', { grade: 69.5 }, '2026-12-29');
    await open('/staff/summary');
    await sees('Grades under 70');
    await tap('Yusuf Example, Math 65, Science 69.5');
    await tap(/^Math, last grade 65/);
    await type('Grade', '70');
    await tap('Save');
    await sees('Saved: Math 70');
    await tap('Back');
    await tap('Back');
    await find('Yusuf Example, Science 69.5');
  });

  test('a teacher does not see them, and the app does not ask', async () => {
    put('Math', { grade: 65 }, '2026-12-29');
    await open('/staff/students');
    await find(/^Yusuf Example/);
    expect(screen.queryByText('Grades under 70')).toBeNull();
    await tap(/^Yusuf Example/);
    await find(/^Math, last grade 65/);
    expect(screen.queryByText(/70|low|under/i)).toBeNull();
    expect(server.getLowGrades).not.toHaveBeenCalled();
  });

  test('with many of them only the first ones show', async () => {
    asAdmin();
    const many = ['Aisha', 'Dawud', 'Hafsa', 'Musa', 'Ruqayya', 'Sumayya'].map((name) => ({ id: name, full_name: `${name} Example`, class_id: 'class-1', current_juz: 5, attendance: null, alert: null }));
    jest.mocked(students.getStudents).mockResolvedValue(many);
    server.getLowGrades.mockResolvedValue([...many, { id: 'left' }].map(({ id }) => ({ student_id: id, course_id: 'math', course: 'Math', grade: 60, day: TODAY })));
    await open('/staff/summary');
    await find('Ruqayya Example, Math 60');
    expect(screen.queryByRole('button', { name: 'Sumayya Example, Math 60' })).toBeNull();
    await tap('Show all 6');
    await find('Sumayya Example, Math 60');
  });

  test('when they do not load, an admin is told, and the rest of the summary still shows', async () => {
    asAdmin();
    server.getLowGrades.mockRejectedValueOnce(NO_CONNECTION).mockRejectedValueOnce(NO_CONNECTION);
    put('Math', { grade: 65 }, '2026-12-29');
    await open('/staff/summary');
    await sees('Attendance and lessons are entered for every class.');
    expect(await screen.findByText(/^Could not load the grades under 70\./, undefined, { timeout: 4000 })).toBeOnTheScreen();
    await tap('Try again');
    await find('Yusuf Example, Math 65');
  });
});
