// Goes through Manage the way an admin does, in the real routes, with a school that lives in this
// file. The first test is the "Done when" of Phase 6.
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import '../../../jest.app';
import { Share } from 'react-native';

import * as auth from '@/features/auth/api';
import { queryClient } from '@/lib/query';
import { Refused } from '@/lib/supabase';

import * as api from './api';
import type { Everyone, Person } from './types';

jest.mock('@/features/auth/api');
jest.mock('./api');

const server = jest.mocked(api);
const ME: Person = {
  id: 'me',
  full_name: 'Salma Example',
  email: 'admin@example.com',
  phone: null,
  staff: { display_name: 'Ustadha Salma', is_admin: true, is_active: true, class_ids: [] },
  child_ids: [],
  messages_on: false,
};
const EMPTY: Everyone = {
  me: 'me',
  settings: { school_name: 'Made-up School', time_zone: 'America/New_York', school_days: [1, 2, 3, 4, 6], starts_at: '08:00:00', daily_message_at: '17:00:00', absence_alert_minutes: 60, study_days_per_year: 200 },
  classes: [],
  students: [],
  courses: [],
  breaks: [],
  schedules: [],
  announcements: [],
  people: [ME],
};
let school: Everyone;
const change = (id: string, changes: Partial<Person>) => {
  school = { ...school, people: school.people.map((one) => (one.id === id ? { ...one, ...changes } : one)) };
};
const changeStudent = (id: string, changes: Partial<Everyone['students'][number]>) => {
  school = { ...school, students: school.students.map((one) => (one.id === id ? { ...one, ...changes } : one)) };
};
const NO_CONNECTION = new Error('no connection');
const NOT_SAVED = 'Not saved. Check the connection and try again.';

const find = (name: string | RegExp, role = 'button') => waitFor(() => screen.getAllByRole(role, { name }).at(-1)!);
const tap = async (name: string | RegExp, role = 'button') => fireEvent.press(await find(name, role));
const type = async (label: string, text: string) => fireEvent.changeText((await screen.findAllByLabelText(label)).at(-1)!, text);
const sees = async (text: string | RegExp) => waitFor(() => expect(screen.getAllByText(text).length).toBeGreaterThan(0));

async function open(address: string) {
  await renderRouter('./src/app', { initialUrl: address });
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-30T17:00:00Z'), advanceTimers: true });
  jest.clearAllMocks();
  queryClient.clear();
  school = EMPTY;
  jest.mocked(auth.isConnectedToDatabase).mockReturnValue(true);
  jest.mocked(auth.onUserChange).mockReturnValue(() => {});
  jest.mocked(auth.getUserId).mockResolvedValue('me');
  jest.mocked(auth.getMe).mockResolvedValue({ fullName: 'Salma Example', email: 'admin@example.com', staffName: 'Ustadha Salma', isAdmin: true, isParent: false });
  server.getEveryone.mockImplementation(async () => school);
  server.saveClass.mockImplementation(async (id, name) => {
    const before = school.classes.find((one) => one.id === id)?.name ?? '';
    school = { ...school, classes: [...school.classes.filter((one) => one.id !== id), { id, name: name ?? before }] };
  });
  server.addStudent.mockImplementation(async (id, student) => {
    school = { ...school, students: [...school.students, { id, left_on: null, ...student }] };
  });
  server.changeStudent.mockImplementation(async (id, changes) => changeStudent(id, changes));
  server.saveCourse.mockImplementation(async (id, name, { add, remove }) => {
    const before = school.courses.find((one) => one.id === id) ?? { name: '', student_ids: [] };
    const student_ids = [...before.student_ids.filter((one) => !remove.includes(one)), ...add];
    school = { ...school, courses: [...school.courses.filter((one) => one.id !== id), { id, name: name ?? before.name, student_ids }] };
  });
  server.addPerson.mockImplementation(async ({ details, staff, child_ids }) => {
    const id = `person-${school.people.length}`;
    school = { ...school, people: [...school.people, { id, ...details, staff: staff && { ...staff, is_active: true }, child_ids, messages_on: false }] };
    return id;
  });
});
afterEach(() => jest.useRealTimers());

/** A school with one class, a student and a parent. */
const SMALL: Everyone = {
  ...EMPTY,
  classes: [{ id: 'a', name: 'Class A' }, { id: 'b', name: 'Class B' }],
  students: [{ id: 'yusuf', full_name: 'Yusuf Example', class_id: 'a', schedule_id: null, left_on: null }],
  people: [ME, { id: 'amina', full_name: 'Amina Example', email: 'amina@example.com', phone: null, staff: null, child_ids: ['yusuf'], messages_on: true }],
};

test('an admin sets up a class, a teacher, two students and their parents using only the app', async () => {
  await open('/staff/record');
  await tap('Manage', 'tab');
  await sees(/add a class first/);
  await tap(/^Classes/);
  await tap('Add a class');
  expect(await find('Enter the name of the class')).toBeDisabled();
  await type('Name of the class', ' Class A ');
  await tap('Save the class');
  await find('Class A, No teacher yet. 0 students');
  await tap('Back');

  await tap(/^People/);
  await tap('Add a teacher');
  await type('Full name', 'Bilal Example');
  await type('Email', 'Bilal@Example.com');
  await type('Name that parents see', 'Ustadh Bilal');
  await tap('Class A');
  await tap('Add the teacher');
  await sees('Teaches Class A');
  await tap('Back');
  await tap('Back');

  await tap(/^Students/);
  for (const name of ['Yusuf Example', 'Safiya Example']) {
    await tap('Add a student');
    await type('Name of the student', name); // the only class is chosen already
    await tap('Add the student');
    await sees('Nobody gets messages about this student yet.');
    if (name === 'Yusuf Example') await tap('Back');
  }
  await tap('Add a parent');
  await type('Full name', 'Amina Example');
  await type('Email', 'amina@example.com');
  await type('Phone number, for texts', '(413) 555-0123');
  await sees('Safiya Example'); // came along from the student's page
  await tap('Change the children');
  await tap('Yusuf Example, Class A');
  await tap('Done');
  await tap('Add the parent');
  await sees('(413) 555-0123');

  const [classA] = school.classes;
  expect(server.addPerson.mock.calls.map(([person]) => person)).toEqual([
    { details: { full_name: 'Bilal Example', email: 'bilal@example.com', phone: null }, staff: { display_name: 'Ustadh Bilal', is_admin: false, class_ids: [classA.id] }, child_ids: [] },
    { details: { full_name: 'Amina Example', email: 'amina@example.com', phone: '+14135550123' }, staff: null, child_ids: expect.arrayContaining(school.students.map(({ id }) => id)) },
  ]);
  expect(school.students.map(({ full_name, class_id }) => [full_name, class_id])).toEqual([['Yusuf Example', classA.id], ['Safiya Example', classA.id]]);

  const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  await tap('Share invitation');
  expect(share.mock.calls[0][0]).toEqual({ message: expect.stringContaining('Sign in with this email: amina@example.com') });
});

test('what is wrong with a new person is said at once, and whose email it already is', async () => {
  school = SMALL;
  await open('/staff/manage/people/new?role=parent&childId=yusuf');
  await type('Phone number, for texts', '12');
  await tap('Add the parent');
  await sees('Enter a name.');
  await sees('Enter ten digits, or a plus and the country code first.');
  expect(server.addPerson).not.toHaveBeenCalled();

  server.addPerson.mockRejectedValueOnce(new Refused('email_taken'));
  await type('Full name', 'Another Example');
  await type('Phone number, for texts', '');
  await type('Email', 'Amina@example.com');
  await tap('Add the parent');
  await sees(/^Amina Example already has this email\./);
  expect((await screen.findAllByDisplayValue('Another Example')).length).toBe(1);
  await tap('Back');
  await tap('Leave');
  await find('People', 'header');
});

test('a student is renamed and moved, and a save that failed keeps what was entered', async () => {
  school = SMALL;
  await open('/staff/manage/students/yusuf');
  server.changeStudent.mockRejectedValueOnce(NO_CONNECTION);
  await type('Name of the student', 'Yusuf  Ahmed ');
  await tap('Class B');
  await tap('Save');
  await sees(NOT_SAVED);
  await tap('Save');
  await find('Yusuf Ahmed', 'header');
  expect(server.changeStudent).toHaveBeenLastCalledWith('yusuf', { full_name: 'Yusuf Ahmed', class_id: 'b' });
  expect(await find('Saved')).toBeDisabled();
});

test('a student is marked as left, and comes back', async () => {
  school = SMALL;
  server.setLeft.mockImplementation(async (_id, left_on) => {
    school = { ...school, students: [{ ...school.students[0], left_on }] };
  });
  await open('/staff/manage/students/yusuf');
  await tap('Mark as left');
  await sees(/^Marked as left on Wednesday 30 December\./);
  expect(server.setLeft).toHaveBeenLastCalledWith('yusuf', '2026-12-30');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Back at the school' })).toBeEnabled()); // the save is over
  await tap('Back');
  await sees('Left the school (1)');
  await tap('Yusuf Example, Amina Example');
  await tap('Back at the school');
  await find('Mark as left');
  expect(server.setLeft).toHaveBeenLastCalledWith('yusuf', null);
});

test('deleting a student asks twice, and either no keeps every record', async () => {
  school = SMALL;
  server.deleteStudent.mockImplementation(async () => {
    school = { ...school, students: [] };
  });
  await open('/staff/manage/students/yusuf');
  await tap('Delete for good');
  await tap('Keep the student');
  await tap('Delete for good');
  await tap('Delete for good'); // the first question
  await sees('Are you sure?');
  await tap('Keep the student');
  expect(server.deleteStudent).not.toHaveBeenCalled();

  await tap('Delete for good');
  await tap('Delete for good');
  await tap('Yes, delete every record');
  await sees('There are no students yet.');
  expect(server.deleteStudent).toHaveBeenCalledWith('yusuf');
});

test('a parent becomes a teacher too, stops teaching, and is removed', async () => {
  school = SMALL;
  server.makeTeacher.mockImplementation(async (id, staff, _changes, { add }) => change(id, { staff: { ...staff, class_ids: add } }));
  server.changeStaff.mockImplementation(async (id, changes) => change(id, { staff: { ...school.people.find((one) => one.id === id)!.staff!, ...changes } }));
  server.removePerson.mockImplementation(async (id) => {
    school = { ...school, people: school.people.filter((one) => one.id !== id) };
    return id;
  });
  await open('/staff/manage/people/amina');
  await sees('Messages on');
  await tap('Make this person a teacher');
  await type('Name that parents see', 'Ustadha Amina');
  await tap('Class B');
  await tap('Make this person a teacher');
  await sees('Teaches Class B');
  expect(server.makeTeacher).toHaveBeenLastCalledWith('amina', { display_name: 'Ustadha Amina', is_admin: false, is_active: true }, { display_name: 'Ustadha Amina' }, { add: ['b'], remove: [] });

  await tap('Change the teaching');
  await tap('Admin too, Sees every class, adds people, and changes the school');
  await tap('Cancel');
  await tap('Leave');
  await tap('Change the teaching');
  await tap('No, Signs them out, and closes the staff view for them');
  await tap('Save the teaching');
  await sees(/^Does not work at the school now/);
  expect(school.people.find(({ id }) => id === 'amina')?.staff).toMatchObject({ is_admin: false, is_active: false });

  await tap('Remove this login');
  await tap('Remove the login');
  await find('People', 'header');
  expect(screen.queryByRole('button', { name: /^Amina/ })).toBeNull();
});

test('a parent without an email cannot become a teacher, and gets one first', async () => {
  school = SMALL;
  change('amina', { email: null, phone: '+14135550123' });
  server.changeDetails.mockImplementation(async (id, details) => {
    change(id, details);
    return id;
  });
  await open('/staff/manage/people/amina');
  await sees('Cannot sign in without an email.');
  expect(screen.queryByRole('button', { name: 'Share invitation' })).toBeNull();
  await tap('Make this person a teacher');
  expect(await find('Add an email first')).toBeDisabled();
  await tap('Cancel');
  await tap('Change the name or contact');
  await type('Email', 'amina@example.com');
  await tap('Save the changes');
  await find('Share invitation');
  expect(server.changeDetails).toHaveBeenCalledWith('amina', { email: 'amina@example.com' });
});

test('admins cannot take their own access away here', async () => {
  school = SMALL;
  await open('/staff/manage/people/me');
  await sees(/^This is you\./);
  expect(screen.queryByRole('button', { name: 'Remove this login' })).toBeNull();
  await tap('Change the teaching');
  await find('Class A');
  expect(screen.queryByRole('button', { name: 'Teacher only' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Yes' })).toBeNull();
});

test('the school settings are changed, but not to a school without a day', async () => {
  school = SMALL;
  await open('/staff/manage/school');
  for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Saturday']) await tap(day);
  expect(await find('Choose the school days')).toBeDisabled();
  await tap('Sunday');
  await tap("The day's record goes out at, one less");
  await sees('4:45 pm');
  await tap('Minutes before parents are told of an absence, one more');
  await tap('Central');
  await tap('Save the settings');
  await waitFor(() => expect(server.saveSettings).toHaveBeenCalledWith({ school_days: [7], daily_message_at: '16:45:00', absence_alert_minutes: 61, time_zone: 'America/Chicago' }));
  await find('Manage', 'header');
});

test('a class name that is taken is not saved, and leaving asks first', async () => {
  school = SMALL;
  await open('/staff/manage/classes/b');
  server.saveClass.mockRejectedValueOnce(new Refused('name_taken'));
  await type('Name of the class', 'Class A');
  await tap('Ustadha Salma, Salma Example');
  await tap('Save the class');
  await sees('There is already a class with this name.');
  expect(server.saveClass).toHaveBeenCalledWith('b', 'Class A', { add: ['me'], remove: [] });
  await tap('Back');
  await tap('Leave');
  await find('Class B, No teacher yet. 0 students');
});

describe('a page that was opened before someone else saved', () => {
  test('does not move a student back who is renamed, and shows the class they are in now', async () => {
    school = SMALL;
    await open('/staff/manage/students/yusuf');
    await type('Name of the student', 'Yusuf Ahmed');
    changeStudent('yusuf', { class_id: 'b' }); // on another phone
    await tap('Save');
    await find('Yusuf Ahmed', 'header');
    expect(server.changeStudent).toHaveBeenCalledWith('yusuf', { full_name: 'Yusuf Ahmed' });
    expect(school.students[0].class_id).toBe('b');
    await find('Saved');
    expect(await find('Class B')).toBeSelected();
    expect(await find('Class A')).not.toBeSelected();
  });

  test('does not make someone an admin again, or let them back in', async () => {
    school = SMALL;
    change('amina', { staff: { display_name: 'Ustadha Amina', is_admin: true, is_active: true, class_ids: [] } });
    await open('/staff/manage/people/amina');
    await tap('Change the teaching');
    await type('Name that parents see', 'Ustadha Amina A.');
    await tap('Save the teaching');
    await waitFor(() => expect(server.changeStaff).toHaveBeenCalledWith('amina', { display_name: 'Ustadha Amina A.' }, { add: [], remove: [] }));
  });

  test('says "Not saved" no longer once it turns out to be saved', async () => {
    school = SMALL;
    await open('/staff/manage/students/yusuf');
    server.changeStudent.mockImplementationOnce(async (id, changes) => {
      changeStudent(id, changes);
      throw NO_CONNECTION; // the answer got lost
    });
    await type('Name of the student', 'Yusuf Ahmed ');
    await tap('Save');
    await waitFor(() => expect(server.changeStudent).toHaveBeenCalled());
    await find('Yusuf Ahmed', 'header');
    expect(await find('Saved')).toBeDisabled();
    expect(screen.queryByText(NOT_SAVED)).toBeNull();
    await tap('Back'); // without a question
    await find('Manage students', 'header');
  });

  test('does not bring an old email back', async () => {
    school = SMALL;
    await open('/staff/manage/people/amina');
    await tap('Change the name or contact');
    await type('Full name', 'Amina  Ahmed');
    await tap('Save the changes');
    await waitFor(() => expect(server.changeDetails).toHaveBeenCalledWith('amina', { full_name: 'Amina Ahmed' }));
  });

  test('sends one setting when one was changed', async () => {
    school = SMALL;
    await open('/staff/manage/school');
    await tap('Central');
    await tap('Save the settings');
    await waitFor(() => expect(server.saveSettings).toHaveBeenCalledWith({ time_zone: 'America/Chicago' }));
  });
});

describe('a choice that is taken back after its answer was lost', () => {
  const SAFIYA = { id: 'safiya', full_name: 'Safiya Example', class_id: 'a', schedule_id: null, left_on: null };
  /** The save arrives, and its answer does not. */
  const lost = (arrives: () => void) => async () => {
    arrives();
    throw NO_CONNECTION;
  };
  const teacher = (is_admin: boolean) => ({ display_name: 'Ustadha Amina', is_admin, is_active: true, class_ids: [] });

  test('a child who was linked by mistake is unlinked', async () => {
    school = { ...SMALL, students: [...SMALL.students, SAFIYA] };
    await open('/staff/manage/people/amina');
    await tap('Change the children');
    await tap('Change the children');
    await tap('Safiya Example, Class A');
    await tap('Done');
    server.saveChildren.mockImplementationOnce(lost(() => change('amina', { child_ids: ['yusuf', 'safiya'] })));
    await tap('Save the children');
    await sees(NOT_SAVED);
    await tap('Change the children');
    await tap('Safiya Example, Class A');
    await tap('Done');
    await tap('Cancel');
    await tap('Keep editing'); // it may be saved, so leaving asks
    await tap('Save the children');
    await waitFor(() => expect(server.saveChildren).toHaveBeenLastCalledWith('amina', { add: [], remove: ['safiya'] }));
    expect(server.saveChildren).toHaveBeenCalledTimes(2);
  });

  test('a child who was unlinked by mistake is linked again', async () => {
    school = { ...SMALL, students: [...SMALL.students, SAFIYA] };
    await open('/staff/manage/people/amina');
    await tap('Change the children');
    await tap('Change the children');
    await tap('Yusuf Example, Class A');
    await tap('Done');
    server.saveChildren.mockImplementationOnce(lost(() => change('amina', { child_ids: [] })));
    await tap('Save the children');
    await sees(NOT_SAVED);
    await tap(/^(Change|Choose) the children$/);
    await tap('Yusuf Example, Class A');
    await tap('Done');
    await tap('Save the children');
    await waitFor(() => expect(server.saveChildren).toHaveBeenLastCalledWith('amina', { add: ['yusuf'], remove: [] }));
  });

  test('a teacher who was made an admin by mistake is none', async () => {
    school = SMALL;
    change('amina', { staff: teacher(false) });
    await open('/staff/manage/people/amina');
    await tap('Change the teaching');
    await tap(/^Admin too/);
    server.changeStaff.mockImplementationOnce(lost(() => change('amina', { staff: teacher(true) })));
    await tap('Save the teaching');
    await sees(NOT_SAVED);
    await tap('Teacher only');
    await type('Name that parents see', 'Ustadha Amina A.');
    await tap('Save the teaching');
    await waitFor(() => expect(server.changeStaff).toHaveBeenLastCalledWith('amina', { display_name: 'Ustadha Amina A.', is_admin: false }, { add: [], remove: [] }));
  });

  test.each([true, false])('the same for someone who was no teacher yet, when the page could load again: %s', async (loads) => {
    school = SMALL;
    await open('/staff/manage/people/amina');
    await tap('Make this person a teacher');
    await type('Name that parents see', 'Ustadha Amina');
    await tap(/^Admin too/);
    await tap('Class B');
    server.makeTeacher.mockImplementationOnce(lost(() => change('amina', { staff: { ...teacher(true), class_ids: ['b'] } })));
    if (!loads) server.getEveryone.mockRejectedValue(NO_CONNECTION);
    await tap('Make this person a teacher');
    await sees(NOT_SAVED);
    await tap('Teacher only');
    await tap('Class B');
    await tap(loads ? 'Save the teaching' : 'Make this person a teacher');
    const sent = [{ display_name: 'Ustadha Amina', is_admin: false }, { add: [], remove: ['b'] }];
    if (loads) await waitFor(() => expect(server.changeStaff).toHaveBeenCalledWith('amina', ...sent));
    else await waitFor(() => expect(server.makeTeacher).toHaveBeenLastCalledWith('amina', { display_name: 'Ustadha Amina', is_admin: false, is_active: true }, ...sent));
  });

  test('an old email is put back', async () => {
    school = SMALL;
    await open('/staff/manage/people/amina');
    await tap('Change the name or contact');
    await type('Email', 'wrong@example.com');
    server.changeDetails.mockRejectedValueOnce(NO_CONNECTION);
    await tap('Save the changes');
    await sees(NOT_SAVED);
    await type('Email', 'amina@example.com');
    await tap('Save the changes');
    await waitFor(() => expect(server.changeDetails).toHaveBeenLastCalledWith('amina', { email: 'amina@example.com' }));
  });

  test('the old time zone is put back', async () => {
    school = { ...SMALL, settings: { ...SMALL.settings, time_zone: 'Europe/London' } }; // none of the usual choices
    await open('/staff/manage/school');
    await tap('Central');
    server.saveSettings.mockImplementationOnce(lost(() => (school = { ...school, settings: { ...school.settings, time_zone: 'America/Chicago' } })));
    await tap('Save the settings');
    await sees(NOT_SAVED);
    await tap('Europe/London');
    await tap('Save the settings');
    await waitFor(() => expect(server.saveSettings).toHaveBeenLastCalledWith({ time_zone: 'Europe/London' }));
  });

  test('a class gets its old name and teachers back', async () => {
    school = SMALL;
    await open('/staff/manage/classes/b');
    await type('Name of the class', 'Class C');
    await tap('Ustadha Salma, Salma Example');
    server.saveClass.mockRejectedValueOnce(NO_CONNECTION);
    await tap('Save the class');
    await sees(NOT_SAVED);
    await type('Name of the class', 'Class B');
    await tap('Ustadha Salma, Salma Example');
    await tap('Save the class');
    await waitFor(() => expect(server.saveClass).toHaveBeenLastCalledWith('b', 'Class B', { add: [], remove: ['me'] }));
  });

  test('a school class gets its old name and students back', async () => {
    school = { ...SMALL, courses: [{ id: 'math', name: 'Math', student_ids: [] }] };
    await open('/staff/manage/school-classes/math');
    const takes = async () => {
      await tap(/ the students$/);
      await tap('Yusuf Example');
      await tap('Done');
    };
    await type('Name of the school class', 'Algebra');
    await takes();
    server.saveCourse.mockRejectedValueOnce(NO_CONNECTION);
    await tap('Save the school class');
    await sees(NOT_SAVED);
    await type('Name of the school class', 'Math');
    await takes();
    await tap('Save the school class');
    await waitFor(() => expect(server.saveCourse).toHaveBeenLastCalledWith('math', 'Math', { add: [], remove: ['yusuf'] }));
  });

  test.each([true, false])('a student goes back to the old class, when the page could load again: %s', async (loads) => {
    school = SMALL;
    await open('/staff/manage/students/yusuf');
    await tap('Class B');
    server.changeStudent.mockImplementationOnce(lost(() => changeStudent('yusuf', { class_id: 'b' })));
    if (!loads) server.getEveryone.mockRejectedValue(NO_CONNECTION);
    await tap('Save');
    if (loads) await find('Saved');
    else await sees(NOT_SAVED);
    await tap('Class A');
    await tap('Save');
    await waitFor(() => expect(server.changeStudent).toHaveBeenLastCalledWith('yusuf', { class_id: 'a' }));
    expect(school.students[0].class_id).toBe('a');
  });

  /** The page loads again, a while after the connection came back. */
  const comesBack = () =>
    act(async () => {
      server.getEveryone.mockImplementation(async () => school);
      void queryClient.invalidateQueries();
      await jest.advanceTimersByTimeAsync(3000);
    });

  test('a student who loads again only after the old class was chosen stays there', async () => {
    school = SMALL;
    await open('/staff/manage/students/yusuf');
    await tap('Class B');
    server.changeStudent.mockImplementationOnce(lost(() => changeStudent('yusuf', { class_id: 'b' })));
    server.getEveryone.mockRejectedValue(NO_CONNECTION);
    await tap('Save');
    await sees(NOT_SAVED);
    await tap('Class A');
    await comesBack();
    expect(await find('Class A')).toBeSelected();
    await tap('Save');
    await find('Saved');
    expect(school.students[0].class_id).toBe('a');
  });

  test('the old name of a student is sent, also after someone else moved the student', async () => {
    school = SMALL;
    await open('/staff/manage/students/yusuf');
    await type('Name of the student', 'Yusuf Ahmed');
    server.changeStudent.mockRejectedValueOnce(NO_CONNECTION);
    await tap('Save');
    await sees(NOT_SAVED);
    changeStudent('yusuf', { class_id: 'b' });
    await comesBack();
    expect(await find('Class B')).toBeSelected();
    await type('Name of the student', 'Yusuf Example');
    await tap('Save');
    await waitFor(() => expect(server.changeStudent).toHaveBeenLastCalledWith('yusuf', { full_name: 'Yusuf Example' }));
  });
});

test('a class page that was opened before a rename does not undo it', async () => {
  school = SMALL;
  await open('/staff/manage/classes/b');
  await tap('Ustadha Salma, Salma Example');
  school = { ...school, classes: school.classes.map((one) => (one.id === 'b' ? { ...one, name: 'Evening class' } : one)) }; // on another phone
  await tap('Save the class');
  await find(/^Evening class, /);
  expect(server.saveClass).toHaveBeenCalledWith('b', null, { add: ['me'], remove: [] });
});

test('a school class is added for a whole class at once, and changed for one student', async () => {
  school = {
    ...SMALL,
    students: [...SMALL.students, { id: 'musa', full_name: 'Musa Example', class_id: 'a', schedule_id: null, left_on: null }, { id: 'layla', full_name: 'Layla Example', class_id: 'b', schedule_id: null, left_on: null }, { id: 'gone', full_name: 'Gone Example', class_id: 'a', schedule_id: null, left_on: '2026-12-01' }],
  };
  await open('/staff/manage');
  await tap('School classes, Math, English and so on');
  await sees('There are no school classes yet.');
  await tap('Add a school class');
  expect(await find('Enter the name of the school class')).toBeDisabled();
  await type('Name of the school class', ' Math ');
  await sees('None chosen yet.');
  await tap('Choose the students');
  await tap('Add all of Class A');
  await tap('Layla Example');
  await tap('Done');
  await sees('3 students');
  await tap('Save the school class');
  await tap('Math, 3 students');
  expect(server.saveCourse).toHaveBeenLastCalledWith(expect.any(String), 'Math', { add: ['yusuf', 'musa', 'layla'], remove: [] });

  await tap('Change the students');
  await tap('Musa Example');
  await find('Add all of Class A'); // not all of them any more
  await tap('Take out all of Class B');
  await tap('Done');
  await tap('Back');
  await tap('Keep editing');
  await tap('Save the school class');
  await find('Math, 1 student');
  expect(server.saveCourse).toHaveBeenLastCalledWith(school.courses[0].id, null, { add: [], remove: ['musa', 'layla'] });
  await tap('Back');
  await find('School classes, Math');
});

test('a page that was opened before a rename does not undo it', async () => {
  school = { ...SMALL, courses: [{ id: 'math', name: 'Math', student_ids: ['yusuf'] }] };
  await open('/staff/manage/school-classes/math');
  await tap('Change the students');
  school = { ...school, courses: [{ id: 'math', name: 'Algebra', student_ids: ['yusuf'] }] }; // on another phone
  await tap(/^Yusuf Example/);
  await tap('Done');
  await tap('Save the school class');
  await find('Algebra, 0 students');
});

test('a school class with a name that is taken is not saved, and one that is gone says so', async () => {
  school = { ...SMALL, courses: [{ id: 'math', name: 'Math', student_ids: ['yusuf'] }] };
  await open('/staff/manage/school-classes/math');
  await sees('1 student');
  server.saveCourse.mockRejectedValueOnce(new Refused('name_taken'));
  await type('Name of the school class', 'English');
  await tap('Save the school class');
  await sees('There is already a class with this name.');
  expect(server.saveCourse).toHaveBeenCalledWith('math', 'English', { add: [], remove: [] });
  await tap('Back');
  await tap('Leave');
  await open('/staff/manage/school-classes/nothing');
  await sees('This school class is not there any more.');
});

describe('schedules', () => {
  const QURAN = { id: 'quran', name: 'Quran only', days: [1, 2, 3, 4], starts_at: '11:00:00' };
  const TWO = { ...SMALL, students: [...SMALL.students, { id: 'musa', full_name: 'Musa Example', class_id: 'a', schedule_id: null, left_on: null }] };

  beforeEach(() => {
    // As the database does it: a schedule that is there already is only corrected.
    server.addSchedule.mockImplementation(async (id, row, corrected = {}) => {
      const there = school.schedules.find((one) => one.id === id);
      school = { ...school, schedules: [there ? { ...there, ...corrected } : { id, ...row }] };
    });
    server.changeSchedule.mockImplementation(async (id, changes) => {
      school = { ...school, schedules: school.schedules.map((one) => (one.id === id ? { ...one, ...changes } : one)) };
    });
    server.saveOnSchedule.mockImplementation(async (id, { add, remove }) => {
      for (const one of add) changeStudent(one, { schedule_id: id });
      for (const one of remove) if (school.students.find((student) => student.id === one)?.schedule_id === id) changeStudent(one, { schedule_id: null });
    });
    server.deleteSchedule.mockImplementation(async (id) => {
      school = { ...school, schedules: [], students: school.students.map((one) => ({ ...one, schedule_id: one.schedule_id === id ? null : one.schedule_id })) };
    });
  });

  test('an admin adds one, puts a student on it, and deletes it', async () => {
    school = TWO;
    await open('/staff/manage');
    await tap('Schedules, For students who come on fewer days');
    await sees(/Everyone else comes on every school day, from 8:00 am\./);
    await tap('Add a schedule');
    expect(await find('Enter the name of the schedule')).toBeDisabled();
    await type('Name of the schedule', ' Quran  only ');
    expect(await find('Choose the days')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Friday' })).toBeNull(); // no school
    for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Saturday', 'Saturday', 'Thursday']) await tap(day);
    for (let quarter = 0; quarter < 12; quarter++) await tap('They start at, one more');
    await sees('11:00 am');
    await tap('Choose the students');
    await tap('Yusuf Example');
    await tap('Done');
    await tap('Save the schedule');
    await tap('Quran only, Monday to Thursday, from 11:00 am. 1 student');
    expect(server.addSchedule).toHaveBeenCalledWith(expect.any(String), { name: 'Quran only', days: [1, 2, 3, 4], starts_at: '11:00:00' }, {});
    await tap('Delete the schedule');
    await tap('Keep the schedule');
    await tap('Delete the schedule');
    await tap('Delete');
    await sees('There are no schedules yet.');
    expect(school.students[0].schedule_id).toBeNull();
  });

  test('a correction counts after a save whose answer got lost, and leaves what someone else changed', async () => {
    school = TWO;
    await open('/staff/manage/schedules/new');
    await type('Name of the schedule', 'Quran');
    await tap('Monday');
    await tap('Choose the students');
    await tap('Yusuf Example');
    await tap('Done');
    server.saveOnSchedule.mockImplementationOnce(async (id, { add }) => {
      for (const one of add) changeStudent(one, { schedule_id: id });
      throw NO_CONNECTION;
    });
    await tap('Save the schedule');
    await sees(NOT_SAVED);
    school = { ...school, schedules: [{ ...school.schedules[0], starts_at: '11:00:00' }] }; // on another phone
    await type('Name of the schedule', 'Quran only');
    await tap('Change the students');
    await tap('Yusuf Example');
    await tap('Musa Example');
    await tap('Done');
    await tap('Save the schedule');
    await find('Quran only, Monday, from 11:00 am. 1 student');
    expect(school.students.map(({ schedule_id }) => schedule_id === school.schedules[0].id)).toEqual([false, true]);
  });

  test('a student added by mistake comes off again after a save whose answer got lost', async () => {
    school = { ...TWO, schedules: [QURAN] };
    await open('/staff/manage/schedules/quran');
    await tap('Choose the students');
    await tap('Musa Example');
    await tap('Done');
    server.saveOnSchedule.mockImplementationOnce(async (id, { add }) => {
      for (const one of add) changeStudent(one, { schedule_id: id });
      throw NO_CONNECTION;
    });
    await tap('Save the schedule');
    await sees(NOT_SAVED);
    await tap('Change the students');
    await tap('Musa Example');
    await tap('Done');
    await tap('Back'); // not without a question
    await tap('Keep editing');
    await tap('Save the schedule');
    await find('Quran only, Monday to Thursday, from 11:00 am. 0 students');
    expect(server.saveOnSchedule).toHaveBeenLastCalledWith('quran', { add: [], remove: ['musa'] });
    expect(server.changeSchedule).toHaveBeenLastCalledWith('quran', {});
  });

  test('changing one sends only the change, says where a student is now, and a name that is taken', async () => {
    school = { ...TWO, schedules: [QURAN, { id: 'early', name: 'Early', days: [1, 5], starts_at: '07:00:00' }] };
    changeStudent('musa', { schedule_id: 'early' });
    await open('/staff/manage/schedules/quran');
    await tap('Thursday');
    await tap('Choose the students');
    await find('Musa Example, Early');
    await tap('Done');
    server.changeSchedule.mockRejectedValueOnce(new Refused('name_taken'));
    await tap('Save the schedule');
    await sees('There is already a schedule with this name.');
    await tap('Save the schedule');
    await find('Quran only, Monday to Wednesday, from 11:00 am. 0 students');
    expect(server.changeSchedule).toHaveBeenLastCalledWith('quran', { days: [1, 2, 3] });
    expect(server.saveOnSchedule).toHaveBeenLastCalledWith('quran', { add: [], remove: [] });
    await find('Early, Monday, from 7:00 am. 1 student');
    await tap(/^Early/);
    await find('Friday, Not a school day'); // can still be taken away
    await open('/staff/manage/schedules/nothing');
    await sees('This schedule is not there any more.');
  });

  test('a student can be put on one from their own page, where it shows only once there is one', async () => {
    school = TWO;
    await open('/staff/manage/students/yusuf');
    await find('Class A');
    expect(screen.queryByText('Schedule')).toBeNull();
    school = { ...TWO, schedules: [QURAN] };
    void queryClient.invalidateQueries();
    await tap('Quran only, Monday to Thursday, from 11:00 am');
    await tap('Save');
    await find('Saved');
    expect(server.changeStudent).toHaveBeenLastCalledWith('yusuf', { schedule_id: 'quran' });
    await tap('Every school day, From 8:00 am');
    await tap('Save');
    await waitFor(() => expect(server.changeStudent).toHaveBeenLastCalledWith('yusuf', { schedule_id: null }));
  });
});

test('the school can start at another time', async () => {
  school = SMALL;
  server.saveSettings.mockResolvedValue();
  await open('/staff/manage/school');
  await tap('The school starts at, one more');
  await tap('Save the settings');
  await waitFor(() => expect(server.saveSettings).toHaveBeenCalledWith({ starts_at: '08:15:00' }));
});

test('a page under Manage loads the school once', async () => {
  school = SMALL;
  await open('/staff/manage/students');
  await find(/^Yusuf Example/);
  await act(() => jest.advanceTimersByTimeAsync(1000));
  expect(server.getEveryone).toHaveBeenCalledTimes(1);
});

test('what was loading during a save does not come back over it', async () => {
  school = SMALL;
  await open('/staff/manage/students');
  await find(/^Yusuf Example/);
  let arrives = () => {};
  server.getEveryone.mockImplementationOnce(() => new Promise((resolve) => (arrives = () => resolve(SMALL))));
  await tap(/^Yusuf Example/);
  await waitFor(() => expect(server.getEveryone).toHaveBeenCalledTimes(2)); // the school again, slowly
  await type('Name of the student', 'Yusuf Changed');
  await tap('Save');
  await waitFor(() => expect(server.changeStudent).toHaveBeenCalledTimes(1));
  await act(async () => arrives()); // what was true before the save
  await find('Saved'); // which waits for the school as it is now
  await tap('Back');
  await find(/^Yusuf Changed/);
  await act(() => jest.advanceTimersByTimeAsync(1000));
  expect(screen.queryByText('Yusuf Example')).toBeNull();
});

test('a load that fails offers to try again, and what is gone says so', async () => {
  server.getEveryone.mockRejectedValueOnce(NO_CONNECTION).mockRejectedValueOnce(NO_CONNECTION);
  await open('/staff/manage/people/nobody');
  expect(await screen.findByText(/^Could not load the school\./, undefined, { timeout: 4000 })).toBeOnTheScreen();
  await tap('Try again');
  await sees('This login is not there any more.');
});

test('says so when a page that is already open could not load again', async () => {
  school = SMALL;
  await open('/staff/manage/people');
  await sees('Amina Example');
  server.getEveryone.mockRejectedValue(NO_CONNECTION);
  void queryClient.refetchQueries({ queryKey: ['everyone'] });
  expect(await screen.findByText(/^Could not load the school\./, undefined, { timeout: 4000 })).toBeOnTheScreen();
  await sees('Amina Example');
});

test('an admin adds a break, moves its last day and deletes it', async () => {
  server.addBreak.mockImplementation(async (id, one) => {
    school = { ...school, breaks: [...school.breaks, { id, ...one }] };
  });
  server.changeBreak.mockImplementation(async (id, changes) => {
    school = { ...school, breaks: school.breaks.map((one) => (one.id === id ? { ...one, ...changes } : one)) };
  });
  server.deleteBreak.mockImplementation(async () => {
    school = { ...school, breaks: [] };
  });
  await open('/staff/manage');
  await tap('School breaks, Holidays, such as spring break');
  await sees('There are no breaks yet.');
  await tap('Add a break');
  expect(await find('Enter the name of the break')).toBeDisabled();
  await type('Name of the break', ' Spring  break ');
  expect(await find('Choose the first day')).toBeDisabled(); // the button at the end
  await fireEvent.press(screen.getAllByRole('button', { name: 'Choose the first day' })[0]);
  await sees('December 2026');
  await tap('The month after');
  await tap('Monday 4 January 2027');
  await waitFor(() => expect(screen.getAllByRole('button', { name: 'Monday 4 January 2027' })).toHaveLength(2)); // one day, until another last day is chosen
  await tap('Monday 4 January 2027');
  expect(await find('Sunday 3 January 2027')).toBeDisabled();
  expect(await find('The month before')).toBeDisabled();
  await tap('Friday 8 January 2027');
  server.addBreak.mockRejectedValueOnce(NO_CONNECTION);
  await tap('Save the break');
  await sees(NOT_SAVED);
  await tap('Save the break');
  await find('Spring break, Monday 4 January 2027 to Friday 8 January 2027');
  const [[first, row], [second]] = server.addBreak.mock.calls;
  expect(row).toEqual({ name: 'Spring break', starts_on: '2027-01-04', ends_on: '2027-01-08' });
  expect(second).toBe(first); // so that a save that did arrive is not added twice
  expect(server.addBreak).toHaveBeenLastCalledWith(first, row, {});

  await tap(/^Spring break/);
  school = { ...school, breaks: [{ ...school.breaks[0], name: 'Winter break' }] }; // on another phone
  await tap('Friday 8 January 2027');
  await tap('Wednesday 6 January 2027');
  await tap('Save the break');
  await find('Winter break, Monday 4 January 2027 to Wednesday 6 January 2027');
  expect(server.changeBreak).toHaveBeenLastCalledWith(first, { ends_on: '2027-01-06' });

  await tap(/^Winter break/);
  await tap('Delete the break');
  await tap('Keep the break');
  expect(server.deleteBreak).not.toHaveBeenCalled();
  await tap('Delete the break');
  await tap('Delete');
  await sees('There are no breaks yet.');
  expect(server.deleteBreak).toHaveBeenCalledWith(first);
});

test('a correction counts after a save whose answer got lost', async () => {
  // What the database does: the first save adds the break, and a later one of the same break only corrects it.
  server.addBreak.mockImplementation(async (id, one, corrected) => {
    const there = school.breaks.find((other) => other.id === id);
    school = { ...school, breaks: [there ? { ...there, ...corrected } : { id, ...one }] };
  });
  const lost = async (...sent: Parameters<typeof server.addBreak>) => {
    await server.addBreak.getMockImplementation()!(...sent);
    throw NO_CONNECTION;
  };
  await open('/staff/manage/breaks/new');
  await type('Name of the break', 'Sprong break');
  await fireEvent.press(screen.getAllByRole('button', { name: 'Choose the first day' })[0]);
  await tap('Thursday 31 December 2026');
  server.addBreak.mockImplementationOnce(lost);
  await tap('Save the break');
  await sees(NOT_SAVED);
  school = { ...school, breaks: [{ ...school.breaks[0], ends_on: '2027-01-04' }] }; // on another phone
  await type('Name of the break', 'Spring break');
  await tap('Save the break');
  await find('Spring break, Thursday 31 December to Monday 4 January 2027');
});

test('a last day that is chosen again after a save whose answer got lost is sent', async () => {
  school = { ...SMALL, breaks: [{ id: 'eid', name: 'Eid', starts_on: '2027-01-05', ends_on: '2027-01-07' }] };
  server.changeBreak.mockImplementation(async (_id, changes) => void (school = { ...school, breaks: [{ ...school.breaks[0], ...changes }] }));
  server.changeBreak.mockImplementationOnce(async (_id, changes) => {
    school = { ...school, breaks: [{ ...school.breaks[0], ...changes, name: 'Eid al-Fitr' }] }; // the name on another phone
    throw NO_CONNECTION;
  });
  await open('/staff/manage/breaks/eid');
  await tap('Thursday 7 January 2027');
  await tap('Saturday 9 January 2027');
  await tap('Save the break');
  await sees(NOT_SAVED);
  await tap('Saturday 9 January 2027');
  await tap('Thursday 7 January 2027');
  expect(await find('Save the break')).toBeEnabled();
  await tap('Save the break');
  await waitFor(() => expect(server.changeBreak).toHaveBeenLastCalledWith('eid', { ends_on: '2027-01-07' }));
  expect(school.breaks[0]).toEqual({ id: 'eid', name: 'Eid al-Fitr', starts_on: '2027-01-05', ends_on: '2027-01-07' });
});

test('a first day after the last one moves it along, and leaving asks first', async () => {
  school = { ...SMALL, breaks: [{ id: 'old', name: 'Autumn break', starts_on: '2026-10-05', ends_on: '2026-10-09' }, { id: 'now', name: 'Winter break', starts_on: '2026-12-24', ends_on: '2026-12-30' }] };
  await open('/staff/manage');
  await tap('School breaks, Winter break, Thursday 24 December to Wednesday 30 December');
  expect((await screen.findAllByRole('button', { name: /break, / })).map(({ props }) => props.accessibilityLabel)).toEqual([
    'Winter break, Thursday 24 December to Wednesday 30 December',
    'Autumn break, Monday 5 October to Friday 9 October',
  ]);
  await tap(/^Winter break/);
  await tap('Thursday 24 December');
  await tap('Thursday 31 December 2026');
  await waitFor(() => expect(screen.getAllByRole('button', { name: 'Thursday 31 December' })).toHaveLength(2));
  await tap('Back');
  await tap('Leave');
  await find('School breaks', 'header');
  expect(server.changeBreak).not.toHaveBeenCalled();
});

describe('announcements', () => {
  const CLASSES = [{ id: 'a', name: 'Class 1' }, { id: 'b', name: 'Class 2' }];

  beforeEach(() => {
    school = { ...SMALL, classes: CLASSES };
    // As the database does it: one that is there already is only corrected.
    server.addAnnouncement.mockImplementation(async (id, row, corrected = {}) => {
      const there = school.announcements.find((one) => one.id === id);
      school = { ...school, announcements: [there ? { ...there, ...corrected } : { id, posted_on: '2026-12-30', ...row }] };
    });
    server.changeAnnouncement.mockImplementation(async (id, changes) => {
      school = { ...school, announcements: school.announcements.map((one) => (one.id === id ? { ...one, ...changes } : one)) };
    });
    server.deleteAnnouncement.mockImplementation(async () => void (school = { ...school, announcements: [] }));
  });

  test('an admin writes one, has to say who it is for, and deletes it', async () => {
    await open('/staff/manage');
    await tap('Announcements, To all parents, or to some classes');
    await sees('There are no announcements yet.');
    await tap('Write an announcement');
    expect(await find('Write the announcement')).toBeDisabled();
    await type('What parents read', ' No school on Friday.\n\nEnjoy the day. ');
    expect(await find('Choose who it is for')).toBeDisabled();
    await tap('Everyone');
    await tap('Class 2'); // instead of everyone
    await tap('Class 1');
    await tap('Class 2');
    await tap('Class 2');
    await tap('Post the announcement');
    await tap(/^Class 1 and Class 2, Wednesday 30 December, No school on Friday/);
    expect(server.addAnnouncement).toHaveBeenCalledWith(expect.any(String), { text: 'No school on Friday.\n\nEnjoy the day.', class_ids: ['a', 'b'] }, {});
    await tap('Everyone');
    await tap('Save the announcement');
    await find(/^Everyone, Wednesday 30 December/);
    expect(server.changeAnnouncement).toHaveBeenCalledWith(expect.any(String), { class_ids: null });
    await tap(/^Everyone, /);
    await tap('Delete the announcement');
    await tap('Keep it');
    await tap('Delete the announcement');
    await tap('Delete');
    await sees('There are no announcements yet.');
  });

  test('a correction counts after a save whose answer got lost', async () => {
    await open('/staff/manage/announcements/new');
    await type('What parents read', 'No shcool');
    await tap('Everyone');
    server.addAnnouncement.mockImplementationOnce(async (...sent) => {
      await server.addAnnouncement.getMockImplementation()!(...sent);
      throw NO_CONNECTION;
    });
    await tap('Post the announcement');
    await sees(NOT_SAVED);
    await type('What parents read', 'No school');
    await tap('Class 1');
    await tap('Post the announcement');
    await find('Class 1, Wednesday 30 December, No school');
    expect(server.addAnnouncement).toHaveBeenLastCalledWith(expect.any(String), { text: 'No school', class_ids: ['a'] }, { text: 'No school', class_ids: ['a'] });
  });

  test('one that is gone says so, and one for a class that is gone can still be opened', async () => {
    school = { ...school, announcements: [{ id: 'old', text: 'Old news', class_ids: ['gone'], posted_on: '2026-12-01' }] };
    await open('/staff/manage/announcements');
    await tap('A class that is not there any more, Tuesday 1 December, Old news');
    await find('Delete the announcement');
    await open('/staff/manage/announcements/nothing');
    await sees('This announcement is not there any more.');
  });
});
