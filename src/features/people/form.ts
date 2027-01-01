// The rules of the Manage forms: what may be saved, and what a change comes down to.

import { emailInput } from '@/features/auth/rules';
import { type Day, daysBetween } from '@/lib/dates';

import { PHONE } from '../../../supabase/functions/_shared/people';
import type { Links } from './api';
import type { Details, ManagedClass, ManagedStudent, Person, ScheduleRow, SchoolBreak, Settings, Staff } from './types';

export const MAX_NAME = 100;

/** Such as "Yusuf Ahmed", without spaces around it or double ones inside. */
export const tidyName = (text: string): string => text.trim().replace(/\s+/g, ' ');

/** "+14135550123" out of "(413) 555-0123". A number from another country starts with a plus. */
export function readPhone(text: string): string | null {
  if (/[^0-9+().\-\s]/.test(text)) return null;
  const digits = text.replace(/[^0-9]/g, '');
  if (!text.trim().startsWith('+') && !/^1?[2-9][0-9]{9}$/.test(digits)) return null; // ten digits, for the US and Canada
  const phone = text.trim().startsWith('+') || digits.length === 11 ? `+${digits}` : `+1${digits}`;
  return PHONE.test(phone) ? phone : null;
}

/** "(413) 555-0123", or the whole number when it is from another country. */
export const phoneText = (phone: string): string => phone.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, '($1) $2-$3');

// Who someone is ----------------------------------------------------------------

export type DetailsDraft = { name: string; email: string; phone: string };

export const startDetails = (person?: Details): DetailsDraft => ({
  name: person?.full_name ?? '',
  email: person?.email ?? '',
  phone: person?.phone ? phoneText(person.phone) : '',
});

export type DetailsProblems = { name?: string; email?: string; phone?: string };

type Needs = {
  /** Staff work in the app, and a login that has an email cannot lose it again. */
  email: boolean;
};

/** What was typed, ready to save, or what is wrong with it. */
export function readDetails(draft: DetailsDraft, needs: Needs): { details: Details } | { problems: DetailsProblems } {
  const full_name = tidyName(draft.name);
  const typedEmail = draft.email.trim() !== '';
  const typedPhone = draft.phone.trim() !== '';
  const email = emailInput.safeParse(draft.email);
  const phone = readPhone(draft.phone);

  const problems: DetailsProblems = {};
  if (full_name === '') problems.name = 'Enter a name.';
  if (typedEmail && !email.success) problems.email = 'Enter an email address, such as name@example.com.';
  if (!typedEmail && needs.email) problems.email = 'An email is needed to sign in.';
  if (typedPhone && phone === null) problems.phone = 'Enter ten digits, or a plus and the country code first.';
  if (!typedEmail && !typedPhone && !needs.email) problems.email = 'Enter an email, or a phone number for someone who only gets texts.';
  if (Object.keys(problems).length > 0) return { problems };
  return { details: { full_name, email: typedEmail && email.success ? email.data : null, phone } };
}

// Choices ---------------------------------------------------------------------

export const toggled = (chosen: readonly string[], id: string): string[] =>
  chosen.includes(id) ? chosen.filter((one) => one !== id) : [...chosen, id];

/** What to add and what to take away to get from one set to the other. */
export const linksToSave = (before: readonly string[], after: readonly string[]): Links => ({
  add: after.filter((id) => !before.includes(id)),
  remove: before.filter((id) => !after.includes(id)),
});

/** The same after earlier tries that failed, as with `changesSince`. */
export const linksSince = (before: readonly (readonly string[])[], after: readonly string[]): Links => ({
  add: after.filter((id) => before.some((one) => !one.includes(id))),
  remove: [...new Set(before.flat())].filter((id) => !after.includes(id)),
});

const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((one) => b.includes(one));

/** Only what differs from how a form was opened. The order in which things were chosen does not count. */
export const changesIn = <Draft extends object>(opened: Draft, draft: Draft): Partial<Draft> => {
  const keys = (Object.keys(draft) as (keyof Draft)[]).filter((key) => {
    const [before, after] = [opened[key], draft[key]];
    return Array.isArray(before) && Array.isArray(after) ? !sameSet(before.map(String), after.map(String)) : before !== after;
  });
  return Object.fromEntries(keys.map((key) => [key, draft[key]])) as Partial<Draft>;
};

/**
 * What a save has to send when earlier tries of it failed: any of them may have arrived with only its answer
 * lost. So whatever one of them had different is sent too, and the rest may have been changed by someone else.
 */
export const changesSince = <Row extends object>(before: readonly Row[], row: Row): Partial<Row> =>
  Object.assign({}, ...before.map((one) => changesIn(one, row)));

export const isChanged = <Draft extends object>(opened: Draft, draft: Draft): boolean => Object.keys(changesIn(opened, draft)).length > 0;

/** The teachers a class can be given: everyone who works at the school now, and whoever already has it. */
export const teachersToChoose = (people: readonly Person[], chosen: readonly string[]): Person[] =>
  people.filter(({ id, staff }) => staff !== null && (staff.is_active || chosen.includes(id)));

/** The students a parent or a school class can be given: everyone at the school now, and whoever is already chosen. */
export const studentsToChoose = (students: readonly ManagedStudent[], chosen: readonly string[], today: string): ManagedStudent[] =>
  students.filter((student) => !hasLeft(student, today) || chosen.includes(student.id));

/** Everyone in a group is added at once, or taken out when all of them were chosen already. */
export const withAll = (chosen: readonly string[], group: readonly string[]): string[] =>
  group.every((id) => chosen.includes(id)) ? chosen.filter((id) => !group.includes(id)) : [...new Set([...chosen, ...group])];

export const hasLeft = ({ left_on }: ManagedStudent, today: string): boolean => left_on !== null && left_on <= today;

/** The only class there is, so that a small school does not have to choose it each time. */
export const onlyClass = (classes: readonly ManagedClass[]): string | null => (classes.length === 1 ? classes[0].id : null);

export type TeachingDraft = Staff & { is_active: boolean };

export const startTeaching = (person?: Person): TeachingDraft =>
  person?.staff ?? { display_name: '', is_admin: false, is_active: true, class_ids: [] };

// School breaks -----------------------------------------------------------------

export type BreakDraft = { name: string; starts_on: Day | null; ends_on: Day | null };

/** A new first day after the last one moves the last one along. So a break of one day takes one choice. */
export const startingOn = ({ ends_on }: BreakDraft, starts_on: Day): Partial<BreakDraft> =>
  ends_on === null || ends_on < starts_on ? { starts_on, ends_on: starts_on } : { starts_on };

export const MOST_BREAK_DAYS = 366; // a wrong year would silence every warning, so the database refuses more

/** What is still missing, in the words of the Save button. Null when it can be saved. */
export function missingFromBreak({ name, starts_on, ends_on }: BreakDraft): string | null {
  if (tidyName(name) === '') return 'Enter the name of the break';
  if (starts_on === null || ends_on === null) return 'Choose the first day';
  return daysBetween(starts_on, ends_on) > MOST_BREAK_DAYS ? 'Longer than a year' : null;
}

/** Now and later in the order of the calendar, and the ones that are over, the latest first. */
export const sortBreaks = (breaks: readonly SchoolBreak[], today: Day) => ({
  coming: breaks.filter(({ ends_on }) => ends_on >= today),
  over: breaks.filter(({ ends_on }) => ends_on < today).reverse(),
});

// Schedules ---------------------------------------------------------------------

export const toggledDay = (days: readonly number[], day: number): number[] =>
  days.includes(day) ? days.filter((one) => one !== day) : [...days, day].sort();

/** What is still missing, in the words of the Save button. Null when it can be saved. */
export function missingFromSchedule({ name, days }: ScheduleRow): string | null {
  if (tidyName(name) === '') return 'Enter the name of the schedule';
  return days.length === 0 ? 'Choose the days' : null;
}

// School settings ---------------------------------------------------------------

/** The zones of the United States. The school is in Massachusetts, so this is more than enough. */
export const TIME_ZONES = [
  { zone: 'America/New_York', name: 'Eastern' },
  { zone: 'America/Chicago', name: 'Central' },
  { zone: 'America/Denver', name: 'Mountain' },
  { zone: 'America/Phoenix', name: 'Arizona' },
  { zone: 'America/Los_Angeles', name: 'Pacific' },
  { zone: 'America/Anchorage', name: 'Alaska' },
  { zone: 'Pacific/Honolulu', name: 'Hawaii' },
];

/** The choices, with the school's own zone among them when it is another one. */
export const zonesToChoose = (current: string) =>
  TIME_ZONES.some(({ zone }) => zone === current) ? TIME_ZONES : [{ zone: current, name: current.replace(/_/g, ' ') }, ...TIME_ZONES];

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((name, n) => ({ day: n + 1, name }));

/** What is still missing, in the words of the Save button. Null when it can be saved. */
export function missingFromSettings({ school_name, school_days }: Settings): string | null {
  if (tidyName(school_name) === '') return 'Enter the name of the school';
  return school_days.length === 0 ? 'Choose the school days' : null;
}

export const settingsToSave = (draft: Settings): Settings => ({
  ...draft,
  school_name: tidyName(draft.school_name),
  school_days: [...draft.school_days].sort(),
});
