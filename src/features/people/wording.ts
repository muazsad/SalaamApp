// The words of the Manage screens.

import { fullDate } from '@/features/children/days';
import type { Day } from '@/lib/dates';
import { Refused } from '@/lib/supabase';

import { clockText } from '@/lib/times';

import { WEEKDAYS, hasLeft } from './form';
import type { AnnouncementRow, BreakRow, Course, Details, Everyone, ManagedClass, ManagedStudent, Person, ScheduleRow } from './types';

/** "1 student", "2 students" */
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "Yusuf, Safiya and Idris" */
export const listed = (names: readonly string[]): string =>
  names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

type NotDone = {
  done?: 'saved' | 'deleted' | 'removed';
  /** What the name that is taken belongs to. */
  named?: 'class' | 'schedule';
  /** To say whose the email or the phone number already is. */
  people?: readonly Person[];
  typed?: Partial<Details>;
};

/** Why something was not saved, and what to do about it. */
export function notSaved(error: Error, { done = 'saved', named = 'class', people = [], typed = {} }: NotDone = {}): string {
  const tryAgain = `Not ${done}. Check the connection and try again.`;
  if (!(error instanceof Refused)) return tryAgain;
  switch (error.problem) {
    case 'email_taken': {
      const owner = people.find(({ email }) => email !== null && email === typed.email);
      return owner
        ? `${owner.full_name} already has this email. Someone who is both a teacher and a parent has one login: open ${owner.full_name} under People and add the rest there.`
        : 'This email already has a login.';
    }
    case 'phone_taken': {
      const owner = people.find(({ phone }) => phone !== null && phone === typed.phone);
      return owner ? `${owner.full_name} already has this phone number.` : 'This phone number already has a login.';
    }
    case 'name_taken':
      return `There is already a ${named} with this name.`;
    case 'email_needed':
      return 'This login needs an email. To stop someone from signing in, remove the login.';
    case 'last_admin':
      return 'This is the only admin. Make someone else an admin first.';
    case 'not_admin':
      return 'Only an admin can do this, and you are not one any more.';
    case 'not_found':
      return `Not ${done}. Someone else has just changed or deleted this. Go back and open it again.`;
    case 'invalid':
      return `Not ${done}. Check what you entered.`;
    case 'failed':
      return tryAgain;
  }
}

/** "Teacher, parent of Idris Example" */
export function roleText({ staff, child_ids }: Person, students: readonly ManagedStudent[]): string {
  const roles: string[] = [];
  if (staff) roles.push(`${staff.is_admin ? 'Admin' : 'Teacher'}${staff.is_active ? '' : ' (not active)'}`);
  const children = students.filter(({ id }) => child_ids.includes(id)).map(({ full_name }) => full_name);
  if (children.length > 0) roles.push(`${staff ? 'parent' : 'Parent'} of ${listed(children)}`);
  return roles.join(', ') || 'Not linked to a child yet';
}

export const messagesText = ({ messages_on }: Person): string => (messages_on ? 'Messages on' : 'No messages yet');

/** "Ustadh Kareem and Ustadha Maryam. 10 students" */
export function classText(classId: string, { people, students }: Everyone, today: string): string {
  const teachers = people.flatMap(({ staff }) => (staff?.is_active && staff.class_ids.includes(classId) ? [staff.display_name] : []));
  const here = students.filter((student) => student.class_id === classId && !hasLeft(student, today));
  return `${listed(teachers) || 'No teacher yet'}. ${count(here.length, 'student')}`;
}

/** "24 students": how many of those who take it are at the school now. */
export const courseText = ({ student_ids }: Course, { students }: Everyone, today: string): string =>
  count(students.filter((student) => student_ids.includes(student.id) && !hasLeft(student, today)).length, 'student');

/** "Monday 1 February to Sunday 7 February", or only the day when it is one. */
export const breakText = ({ starts_on, ends_on }: Pick<BreakRow, 'starts_on' | 'ends_on'>, today: Day): string =>
  starts_on === ends_on ? fullDate(starts_on, today) : `${fullDate(starts_on, today)} to ${fullDate(ends_on, today)}`;

/** "Monday to Thursday and Saturday". Two days in a row are named one by one. */
export function daysText(days: readonly number[]): string {
  const runs: number[][] = [];
  for (const day of [...days].sort()) {
    const run = runs.at(-1);
    if (run?.at(-1) === day - 1) run.push(day);
    else runs.push([day]);
  }
  const name = (day: number) => WEEKDAYS[day - 1].name;
  return listed(runs.flatMap((run) => (run.length > 2 ? [`${name(run[0])} to ${name(run.at(-1)!)}`] : run.map(name))));
}

/** "Monday to Thursday, from 11:00 am". Days on which the school is closed are left out. */
export function scheduleText({ days, starts_at }: Pick<ScheduleRow, 'days' | 'starts_at'>, schoolDays: readonly number[]): string {
  const open = days.filter((day) => schoolDays.includes(day));
  return `${daysText(open) || 'No school day'}, from ${clockText(starts_at)}`;
}

/** The app's address in the stores, or the page that leads there. There is none before the release. */
const APP_LINK = process.env.EXPO_PUBLIC_APP_LINK || null;

/** What "Share invitation" puts in the message, ready to send. */
export function invitationText({ school, email, link = APP_LINK }: { school: string; email: string; link?: string | null }): string {
  return [
    `${school} uses the ControlPad app.`,
    link ? `Get the app: ${link}` : 'The school will tell you where to get the app.',
    `Sign in with this email: ${email}`,
    'There is no password. The app sends a 6-digit code to that email.',
  ].join('\n');
}

/** "Everyone", or "Class 1 and Class 2". A class that was deleted has no name any more. */
export function audienceText({ class_ids }: AnnouncementRow, classes: readonly ManagedClass[]): string {
  if (class_ids === null) return 'Everyone';
  return listed(classes.filter(({ id }) => class_ids.includes(id)).map(({ name }) => name)) || 'A class that is not there any more';
}

/** How an announcement begins, for the list of them. */
export const beginning = (text: string): string => (text.length > 100 ? `${text.slice(0, 100).trimEnd()} ...` : text).replace(/\s+/g, ' ');
