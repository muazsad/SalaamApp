import { Refused } from '@/lib/supabase';

import type { Everyone, ManagedStudent, Person } from './types';
import { beginning, classText, courseText, daysText, invitationText, listed, messagesText, notSaved, roleText, scheduleText } from './wording';

const student = (id: string, left_on: string | null = null): ManagedStudent => ({ id, full_name: `${id} Example`, class_id: 'class', schedule_id: null, left_on });
const person = (changes: Partial<Person>): Person => ({ id: 'p', full_name: 'Kareem Example', email: 'kareem@example.com', phone: null, staff: null, child_ids: [], messages_on: false, ...changes });
const TEACHER = { display_name: 'Ustadh Kareem', is_admin: false, is_active: true, class_ids: ['class'] };

test('names are listed the way they are said', () => {
  expect(listed([])).toBe('');
  expect(listed(['A'])).toBe('A');
  expect(listed(['A', 'B', 'C'])).toBe('A, B and C');
});

test('a person is described by what they are at the school', () => {
  const students = [student('Idris'), student('Safiya')];
  expect(roleText(person({ child_ids: ['Idris', 'Safiya'] }), students)).toBe('Parent of Idris Example and Safiya Example');
  expect(roleText(person({ staff: TEACHER, child_ids: ['Idris'] }), students)).toBe('Teacher, parent of Idris Example');
  expect(roleText(person({ staff: { ...TEACHER, is_admin: true } }), students)).toBe('Admin');
  expect(roleText(person({ staff: { ...TEACHER, is_active: false } }), students)).toBe('Teacher (not active)');
  expect(roleText(person({}), students)).toBe('Not linked to a child yet');
  expect(messagesText(person({}))).toBe('No messages yet');
  expect(messagesText(person({ messages_on: true }))).toBe('Messages on');
});

test('a school class is described by how many students who are here take it', () => {
  const everyone = { students: [student('a'), student('b', '2026-12-01'), student('c')] } as unknown as Everyone;
  expect(courseText({ id: 'math', name: 'Math', student_ids: ['a', 'b'] }, everyone, '2026-12-30')).toBe('1 student');
});

test('a class is described by its teachers and the students who are here', () => {
  const everyone = { people: [person({ staff: TEACHER })], students: [student('a'), student('b', '2026-12-01')] } as unknown as Everyone;
  expect(classText('class', everyone, '2026-12-30')).toBe('Ustadh Kareem. 1 student');
  expect(classText('other', everyone, '2026-12-30')).toBe('No teacher yet. 0 students');
});

test('a refusal says what to do, and names whoever has the email', () => {
  const taken = notSaved(new Refused('email_taken'), { people: [person({})], typed: { email: 'kareem@example.com' } });
  expect(taken).toMatch(/^Kareem Example already has this email\./);
  expect(notSaved(new Refused('email_taken'))).toBe('This email already has a login.');
  const people = [person({ full_name: 'Amina Example' }), person({ phone: '+14135550123' })];
  expect(notSaved(new Refused('phone_taken'), { people, typed: { phone: '+14135550123' } })).toBe('Kareem Example already has this phone number.');
  expect(notSaved(new Refused('phone_taken'), { people, typed: { phone: '+14135550199' } })).toBe('This phone number already has a login.');
  expect(notSaved(new Refused('last_admin'))).toMatch(/only admin/);
  expect(notSaved(new Error('no connection'))).toBe('Not saved. Check the connection and try again.');
  expect(notSaved(new Error('no connection'), { done: 'deleted' })).toBe('Not deleted. Check the connection and try again.');
  expect(notSaved(new Refused('failed'))).toBe('Not saved. Check the connection and try again.');
});

test('an invitation holds the email to sign in with, and the link once there is one', () => {
  const invitation = { school: 'Made-up Quran School', email: 'amina@example.com' };
  expect(invitationText({ ...invitation, link: 'https://example.com/app' })).toBe(
    'Made-up Quran School uses the ControlPad app.\nGet the app: https://example.com/app\nSign in with this email: amina@example.com\nThere is no password. The app sends a 6-digit code to that email.',
  );
  expect(invitationText({ ...invitation, link: null })).toMatch(/The school will tell you where to get the app\./);
});

test.each([
  [[1, 2, 3, 4, 6], 'Monday to Thursday and Saturday'],
  [[4, 1], 'Monday and Thursday'],
  [[5, 6], 'Friday and Saturday'],
  [[1, 2, 4, 5, 6, 7], 'Monday, Tuesday and Thursday to Sunday'],
  [[7], 'Sunday'],
])('the days %j are %s', (days, text) => expect(daysText(days)).toBe(text));

test('a schedule is told by its days and its start, without the days on which the school is closed', () => {
  expect(scheduleText({ days: [1, 2, 3, 5], starts_at: '11:00:00' }, [1, 2, 3, 4])).toBe('Monday to Wednesday, from 11:00 am');
  expect(scheduleText({ days: [5], starts_at: '08:15:00' }, [1, 2, 3, 4])).toBe('No school day, from 8:15 am');
});

test('the list of announcements shows how each one begins', () => {
  expect(beginning('No school.\n\nEnjoy the day.')).toBe('No school. Enjoy the day.');
  expect(beginning('a'.repeat(100))).toBe('a'.repeat(100));
  expect(beginning(`${'a'.repeat(99)} bcd`)).toBe(`${'a'.repeat(99)} ...`);
});
