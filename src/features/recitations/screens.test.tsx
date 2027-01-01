// Goes through the screens the way a teacher does, and counts the taps.

import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import '../../../jest.app';

import * as auth from '@/features/auth/api';
import * as studentPage from '@/features/students/api';
import { addDays, dayText } from '@/lib/dates';
import { queryClient } from '@/lib/query';

import * as api from './api';
import { chooseEnd, edit, saveInput, startDraft } from './form';
import { openSchool } from './made-up/server';
import { NotYourStudent } from './problems';
import type { Part } from './types';

jest.mock('@/features/auth/api');
jest.mock('@/features/students/api');
jest.mock('./api');

const server = jest.mocked(api);
let isOnline = true;
const online = (isConnected: boolean) => void (isOnline = isConnected);
const reach = () => {
  if (!isOnline) throw new Error('No connection.');
};
let taps = 0;

// The made-up class lives as long as this file, so every test records a different student.
const school = openSchool();
const TODAY = school.today();

/** What a teacher can see and touch: the screen in front, not the list behind it. */
const find = (name: string | RegExp, role = 'button') => waitFor(() => screen.getAllByRole(role, { name }).at(-1)!);
async function tap(name: string | RegExp, role = 'button') {
  const target = await find(name, role);
  await fireEvent.press(target);
  taps += 1;
}
const heading = (name: string) => find(name, 'header');

beforeEach(async () => {
  jest.clearAllMocks();
  jest.mocked(auth.isConnectedToDatabase).mockReturnValue(true);
  jest.mocked(auth.onUserChange).mockReturnValue(() => {});
  jest.mocked(auth.getUserId).mockResolvedValue('teacher');
  jest.mocked(auth.getMe).mockResolvedValue({ fullName: 'Maryam Example', email: null, staffName: 'Ustadha Maryam', isAdmin: false, isParent: false });
  jest.mocked(studentPage.getSchool).mockResolvedValue(school.home);
  jest.mocked(studentPage.getStudents).mockImplementation(async () =>
    school.classDay('class-1', TODAY).map(({ id, full_name, current_juz, attendance, alert }) => ({ id, full_name, class_id: 'class-1', current_juz, attendance, alert })),
  );
  jest.mocked(studentPage.getDetails).mockResolvedValue({ setup: null, finished: [], tests: [], booked: null, sabaqs: [], attendance: [] });
  jest.mocked(studentPage.getWeek).mockResolvedValue({ lessons: [], attendance: [] });
  server.getClassDay.mockImplementation(async ({ classId, day }, student) => {
    reach();
    return school.classDay(classId, day).filter(({ id }) => student === undefined || id === student);
  });
  server.saveRecitation.mockImplementation(async (input) => {
    reach();
    school.save(input);
  });
  server.deleteRecitation.mockImplementation(async (student, id, putBack) => {
    reach();
    const record = school.classDay('class-1', TODAY).find((one) => one.id === student)?.recitations.find((one) => one.id === id);
    if (record) school.remove(student, record.day, record, putBack);
  });
  online(true);
  queryClient.clear();
  await renderRouter('./src/app', { initialUrl: '/' });
  await heading("Today's class");
  taps = 0;
});

test('a normal sabaq takes four taps, and a whole student eight', async () => {
  await tap(/^Yusuf Ahmed, sabaq/);
  await tap(/^An-Nisa 49, \d+ lines$/);
  await tap('Good', 'radio');
  await tap('Save');
  await find('Sabaq, recorded', 'tab');
  expect(taps).toBe(4);

  await tap('Good', 'radio');
  await tap('Save');
  await find('Para, recorded', 'tab');
  expect(taps).toBe(6);

  await tap('Mistakes', 'radio');
  await tap('Save');
  await heading('Zaynab Saeed'); // the next student who still needs a lesson
  expect(taps).toBe(8);
});

test('a save that fails keeps everything, and Retry sends it', async () => {
  await tap(/^Aisha Rahman, sabaq/);
  await tap(/^An-Nisa 41, \d+ lines$/);
  await tap(/^Details/);
  await tap('Mistakes (parents never see this), one more');
  await tap('Mistakes', 'radio');
  online(false);
  await tap('Save');
  await waitFor(() => screen.getByText('Not saved. Check the connection and try again.'));
  expect(screen.getByText('An-Nisa 39 to 41')).toBeOnTheScreen();
  expect(screen.getByText('Details: 1 counted')).toBeOnTheScreen();
  online(true);
  await tap('Retry');
  await find('Sabaq, recorded', 'tab');
  // The same save, sent again: whatever happened to the first one, it counts once.
  const [first, again] = server.saveRecitation.mock.calls;
  expect(again).toEqual(first);
});

test('what is changed after a failed save is a new save', async () => {
  await tap(/^Bilal Hassan, sabaq/);
  await tap('Para', 'tab');
  await tap('Good', 'radio');
  online(false);
  await tap('Save');
  await waitFor(() => screen.getByText('Not saved. Check the connection and try again.'));
  await tap('Mistakes', 'radio');
  online(true);
  await tap('Retry');
  await waitFor(() => expect(server.saveRecitation).toHaveBeenCalledTimes(2));
  const [[, first], [, again]] = server.saveRecitation.mock.calls;
  expect(again).not.toBe(first);
});

test('"Not saved" does not follow the teacher to another part', async () => {
  await tap(/^Fatima Noor, sabaq/);
  await tap('Para', 'tab');
  await tap('Good', 'radio');
  online(false);
  await tap('Save');
  await waitFor(() => screen.getByText('Not saved. Check the connection and try again.'));
  online(true);
  await tap('Dhor 1', 'tab');
  await tap('Leave');
  await find('1st quarter');
  expect(screen.queryByText('Not saved. Check the connection and try again.')).toBeNull();
});

test('a save that the school no longer allows does not blame the connection', async () => {
  await tap(/^Hafsa Ali, sabaq/);
  await tap('Para', 'tab');
  await tap('Good', 'radio');
  server.saveRecitation.mockRejectedValueOnce(new NotYourStudent());
  await tap('Save');
  await waitFor(() => screen.getByText(/^Not saved. This student is not in one of your classes any more/));
  expect(await find('Good', 'radio')).toBeChecked(); // what was entered is still there
});

test('leaving with something unsaved asks first', async () => {
  await tap(/^Hafsa Ali, sabaq/);
  await tap('Good', 'radio');
  await tap('Para', 'tab');
  await tap('Keep editing');
  expect(await find('Good', 'radio')).toBeChecked();
  await tap('Back to the class');
  await tap('Leave');
  await heading("Today's class");
});

test('an absent student cannot be opened', async () => {
  expect(await waitFor(() => screen.getByLabelText('Ibrahim Saleh, Absent. Parents told'))).toBeDisabled();
});

test('a deleted record is not recorded any more, and its portion is next again', async () => {
  await tap(/^Musa Farooq, sabaq/);
  await tap('Para', 'tab');
  await tap('Good', 'radio');
  await tap('Save');
  await tap('Para, recorded', 'tab');
  await tap('Delete this record');
  await tap('Delete');
  await waitFor(() => screen.getByText('Deleted: Musa Farooq, Para'));
  await find('Para', 'tab');
  await find('Choose a result');
});

test('a lesson that was saved is not called unsaved when the connection drops right after', async () => {
  await tap(/^Khadija Omar, sabaq/);
  await tap('Para', 'tab');
  await tap('Good', 'radio');
  server.saveRecitation.mockImplementationOnce(async (input) => {
    school.save(input);
    online(false);
  });
  await tap('Save');
  await waitFor(() => screen.getByText('Saved: Khadija Omar, Para'));
  expect(screen.queryByText('Not saved. Check the connection and try again.')).toBeNull();
  online(true);
  await tap('Back to the class');
  // The class loads again by itself, a second after the try that failed.
  await waitFor(() => screen.getByRole('button', { name: /^Khadija Omar, sabaq, not recorded, para, good/ }), { timeout: 4000 });
});

test('a correction that is taken back after its answer was lost is sent as it was', async () => {
  const more = 'Mistakes (parents never see this), one more';
  await tap(/^Khadija Omar, sabaq/);
  await tap('Para, recorded', 'tab');
  await tap(/^Details/);
  await tap(more);
  await tap('Save');
  await tap('Para, recorded', 'tab');
  const counted = () => school.classDay('class-1', TODAY).find(({ full_name }) => full_name === 'Khadija Omar')!.recitations.find(({ kind }) => kind === 'sabaq_para')!.mistakes;
  const before = counted();
  expect(before).not.toBeNull();

  server.saveRecitation.mockImplementationOnce(async (input) => {
    school.save(input);
    throw new Error('No connection.');
  });
  await tap(/^Details/);
  await tap(more);
  await tap('Save');
  await waitFor(() => screen.getByText('Not saved. Check the connection and try again.'));
  expect(counted()).toBe(before! + 1);
  await tap(more.replace('more', 'less'));
  await tap('Back to the class');
  await tap('Keep editing'); // the other count may be saved, so leaving asks
  await tap('Retry');
  await waitFor(() => screen.getByText('Saved: Khadija Omar, Para'));
  expect(counted()).toBe(before);
});

test('a deletion whose answer was lost turns out to be done', async () => {
  await tap(/^Khadija Omar, sabaq/);
  await tap('Para, recorded', 'tab');
  server.deleteRecitation.mockImplementationOnce(async (student, _id, putBack) => {
    const record = school.classDay('class-1', TODAY).find(({ id }) => id === student)!.recitations.find(({ kind }) => kind === 'sabaq_para')!;
    school.remove(student, record.day, record, putBack);
    throw new Error('No connection.');
  });
  await tap('Delete this record');
  await tap('Delete');
  await find('Choose a result');
  await find('Para', 'tab');
  expect(screen.queryByText(/^Not deleted/)).toBeNull();
});

/** Someone else records a part of today's lesson on another phone, as it is set as next. */
function heardBySomeoneElse(name: string, part: Part) {
  const student = school.classDay('class-1', TODAY).find(({ full_name }) => full_name === name)!;
  const form = { student, part, day: TODAY, today: TODAY };
  const opened = startDraft(form);
  const draft = part.kind === 'sabaq' ? chooseEnd(student, opened, opened.start!) : opened;
  school.save(saveInput(form, edit(draft, { result: 'good' }))!);
}

/** The class loads again, and the screen has drawn what came in. */
const theClassLoadsAgain = () =>
  act(async () => {
    await queryClient.invalidateQueries({ queryKey: ['class-day'] });
    await jest.advanceTimersByTimeAsync(50);
  });

test('a lesson that someone else recorded meanwhile opens as it was recorded', async () => {
  await tap(/^Safiya Karim, sabaq/);
  await tap('Para', 'tab');
  heardBySomeoneElse('Safiya Karim', { kind: 'sabaq_para', slot: 1 });
  await act(() => queryClient.invalidateQueries({ queryKey: ['class-day'] }));
  expect(await find('Saved')).toBeDisabled(); // nothing to save, so nothing is replaced by accident
  expect(await find('Good', 'radio')).toBeChecked();
  await find('Delete this record');
});

test('what is being entered stays when someone else records the same part', async () => {
  await tap(/^Maryam Aziz, sabaq/);
  await tap('Para', 'tab');
  await tap('Mistakes', 'radio');
  heardBySomeoneElse('Maryam Aziz', { kind: 'sabaq_para', slot: 1 });
  await act(() => queryClient.invalidateQueries({ queryKey: ['class-day'] }));
  await waitFor(() => screen.getByText(/^Already recorded: Good/));
  expect(await find('Mistakes', 'radio')).toBeChecked();
  expect(screen.queryByRole('button', { name: 'Delete this record' })).toBeNull(); // it is not the one opened here
});

test.each([
  ['a note', async () => {
    await tap(/^Details/);
    await tap('Write a note');
    await fireEvent.changeText(await waitFor(() => screen.getByLabelText('Note to parents')), 'Please listen');
  }, async () => {
    await tap('Done');
    expect(screen.getAllByText('Please listen').at(-1)).toBeOnTheScreen();
  }],
  ['a page on the keypad', async () => {
    await tap(/^First page, \d+, type a number$/);
    await fireEvent.changeText(await waitFor(() => screen.getByLabelText('First page')), '151');
  }, async () => {
    await tap('Done');
    await find('First page, 151, type a number');
  }],
])('%s that is being typed is never put on top of a lesson that someone else recorded', async (_, type, close) => {
  await tap(/^Zaynab Saeed, sabaq/);
  await tap(/^Para/, 'tab');
  await type();
  heardBySomeoneElse('Zaynab Saeed', { kind: 'sabaq_para', slot: 1 });
  await theClassLoadsAgain();
  await close();
  expect(await find('Good', 'radio')).not.toBeChecked(); // their result is not taken over with what was typed here
  await find('Choose a result');
  school.remove(school.classDay('class-1', TODAY).find(({ full_name }) => full_name === 'Zaynab Saeed')!.id, TODAY, { kind: 'sabaq_para', slot: 1 }, null);
});

test('a sheet that is closed without entering anything leaves the form to follow again', async () => {
  await tap(/^Zaynab Saeed, sabaq/);
  await tap(/^Para/, 'tab');
  await tap(/^First page, \d+, type a number$/);
  heardBySomeoneElse('Zaynab Saeed', { kind: 'sabaq_para', slot: 1 });
  await theClassLoadsAgain();
  await tap('Close');
  expect(await find('Saved')).toBeDisabled();
  expect(await find('Good', 'radio')).toBeChecked();
});

test('Save goes on to the next student as they are now, not as the list was loaded', async () => {
  await tap(/^Hamza Idris, sabaq/);
  await tap('Dhor', 'tab');
  await tap('Good', 'radio');
  heardBySomeoneElse('Khadija Omar', { kind: 'sabaq', slot: 1 });
  await tap('Save');
  await heading('Khadija Omar');
  await find('Sabaq, recorded', 'tab');
  expect(await find('Good', 'radio')).toBeChecked();
});

test('someone else marking the student absent does not take away what was entered', async () => {
  await tap(/^Abdurrahman Siddiqui-Khan, sabaq/);
  await tap('Para', 'tab');
  await tap('Mistakes', 'radio');
  server.getClassDay.mockImplementation(async ({ classId, day }) =>
    school.classDay(classId, day).map((one) => (one.full_name.startsWith('Abdurrahman') ? { ...one, attendance: 'absent', alert: { state: 'nobody' } } : one)),
  );
  await act(() => queryClient.invalidateQueries({ queryKey: ['class-day'] }));
  expect(await find('Mistakes', 'radio')).toBeChecked();
  await tap('Save');
  await waitFor(() => screen.getByText('Abdurrahman Siddiqui-Khan is marked absent.'));
  expect(server.saveRecitation).toHaveBeenCalled();
});

test('a new student is set up first, and Back leads to the class again', async () => {
  await tap('Dawud Malik, Not set up yet');
  await waitFor(() => screen.getByText('Set up Dawud Malik first'));
  await tap('Back');
  await heading("Today's class");
});

test('the arrow opens the student page, also for a student who is absent', async () => {
  await tap('Ibrahim Saleh, open the student page');
  await heading('Ibrahim Saleh');
  await tap('Back');
  await heading("Today's class");
});

test('an earlier day is not called today', async () => {
  await tap(/choose another day$/);
  await tap(dayText(addDays(TODAY, -1)));
  await heading('Earlier class');
  await tap('Back to today');
  await heading("Today's class");
});

test('a class that is not this teacher’s does not open', async () => {
  const student = school.classDay('class-1', TODAY)[0].id;
  await renderRouter('./src/app', { initialUrl: `/staff/record/${student}?classId=class-2&day=${TODAY}&kind=sabaq&slot=1` });
  await waitFor(() => screen.getByText('This is not one of your classes.'));
  await renderRouter('./src/app', { initialUrl: `/staff/record/juz-test?classId=class-2&day=${TODAY}` });
  await waitFor(() => screen.getByText('This is not one of your classes.'));
  expect(server.getClassDay.mock.calls.map(([of]) => of.classId)).not.toContain('class-2');
});
