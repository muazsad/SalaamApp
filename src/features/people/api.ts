// What an admin reads and changes about the school. Logins, and the names, emails and phone numbers
// that belong to them, are changed by the Edge Function manage-people. Everything else goes straight
// to the database, whose rules let only an active admin do it. `npm run people:test` checks both.
//
// A change names only what was changed on that page. Everything else may have been changed by someone else
// since the page was opened, and sending it again would undo that.

import { getUserId } from '@/features/auth/api';
import type { Day } from '@/lib/dates';
import { hasSome, type Links } from '@/lib/changes';
import { callFunction, Refused, rows, supabase } from '@/lib/supabase';

import { LAST_ADMIN } from '../../../supabase/functions/_shared/people';
import type { AnnouncementRow, BreakRow, Details, Everyone, NewPerson, ScheduleRow, Settings, StaffRow, StudentRow } from './types';

const byName = (a: { full_name: string }, b: { full_name: string }) => a.full_name.localeCompare(b.full_name);

export async function getEveryone(): Promise<Everyone> {
  const [me, settings, classes, students, courses, breaks, schedules, announcements, people] = await Promise.all([
    getUserId(),
    supabase
      .from('school_settings')
      .select('school_name, time_zone, school_days, starts_at, daily_message_at, absence_alert_minutes, study_days_per_year')
      .single(),
    supabase.from('classes').select('id, name'),
    supabase.from('students').select('id, full_name, class_id, schedule_id, left_on'),
    supabase.from('courses').select('id, name, course_students(student_id)'),
    supabase.from('school_breaks').select('id, name, starts_on, ends_on').order('starts_on').order('ends_on'),
    supabase.from('schedules').select('id, name, days, starts_at'),
    supabase.from('announcements').select('id, text, class_ids, posted_on').order('posted_at', { ascending: false }).order('id').limit(100),
    supabase
      .from('profiles')
      .select('id, full_name, email, phone, staff(display_name, is_admin, is_active, class_teachers(class_id)), guardians(student_id), push_tokens(profile_id)'),
  ]);
  if (me === null) throw new Error('Nobody is signed in.');
  return {
    me,
    settings: rows(settings),
    classes: rows(classes).sort((a, b) => a.name.localeCompare(b.name)),
    students: rows(students).sort(byName),
    courses: rows(courses)
      .map(({ course_students, ...course }) => ({ ...course, student_ids: course_students.map(({ student_id }) => student_id) }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    breaks: rows(breaks),
    schedules: rows(schedules).sort((a, b) => a.name.localeCompare(b.name)),
    announcements: rows(announcements),
    people: rows(people)
      .map(({ staff, guardians, push_tokens, ...person }) => ({
        ...person,
        staff: staff && {
          display_name: staff.display_name,
          is_admin: staff.is_admin,
          is_active: staff.is_active,
          class_ids: staff.class_teachers.map(({ class_id }) => class_id),
        },
        child_ids: guardians.map(({ student_id }) => student_id),
        messages_on: push_tokens.length > 0,
      }))
      .sort(byName),
  };
}

// Logins ----------------------------------------------------------------------

/** Gives the id of the new person. */
export const addPerson = (person: NewPerson): Promise<string> => callFunction('manage-people', { action: 'add', ...person });

/** The function takes all three, so the other two are read again right before. */
export async function changeDetails(personId: string, changes: Partial<Details>): Promise<string> {
  const now = await supabase.from('profiles').select('full_name, email, phone').eq('id', personId).maybeSingle();
  check(now);
  if (!now.data) throw new Refused('not_found');
  return callFunction('manage-people', { action: 'change', person_id: personId, details: { ...now.data, ...changes } });
}

export const removePerson = (personId: string): Promise<string> => callFunction('manage-people', { action: 'remove', person_id: personId });

// Rows ------------------------------------------------------------------------

type Answer = { data: unknown[] | null; error: (Error & { code?: string }) | null };

/** Turns the database's own reasons for refusing something into ours. */
function check({ error }: Pick<Answer, 'error'>): void {
  if (!error) return;
  if (error.code === LAST_ADMIN) throw new Refused('last_admin');
  if (error.code === '23505') throw new Refused('name_taken'); // only the names of classes, school classes and schedules have to differ
  if (error.code === '23514') throw new Refused('invalid'); // what someone else saved meanwhile does not go with it
  if (error.code === '23503') throw new Refused('not_found'); // it names something that was deleted meanwhile
  throw error;
}

/** The database does not complain about a change to a row that is gone or may not be changed: it changes nothing. */
function checkChanged({ data, error }: Answer): void {
  check({ error });
  if (data?.length === 0) throw new Refused('not_found');
}

/**
 * The class first and its teachers after. Saving again repeats both without harm. The name is null when it was
 * not changed.
 */
export async function saveClass(id: string, name: string | null, teachers: Links): Promise<void> {
  if (name !== null) check(await supabase.from('classes').upsert({ id, name }));
  if (teachers.add.length > 0) {
    check(await supabase.from('class_teachers').upsert(teachers.add.map((teacher_id) => ({ class_id: id, teacher_id })), { ignoreDuplicates: true }));
  }
  if (teachers.remove.length > 0) check(await supabase.from('class_teachers').delete().eq('class_id', id).in('teacher_id', teachers.remove));
}

/** The same for a school class and the students who take it. Someone who is taken out keeps the grades. */
export async function saveCourse(id: string, name: string | null, students: Links): Promise<void> {
  if (name !== null) check(await supabase.from('courses').upsert({ id, name }));
  if (students.add.length > 0) {
    check(await supabase.from('course_students').upsert(students.add.map((student_id) => ({ course_id: id, student_id })), { ignoreDuplicates: true }));
  }
  if (students.remove.length > 0) check(await supabase.from('course_students').delete().eq('course_id', id).in('student_id', students.remove));
}

/**
 * Sent again after an answer got lost, it is not added twice. Then only what was corrected since the earlier try
 * is changed, so that it does not undo what someone else changed.
 */
export async function addBreak(id: string, schoolBreak: BreakRow, corrected: Partial<BreakRow> = {}): Promise<void> {
  const added = await supabase.from('school_breaks').upsert({ id, ...schoolBreak }, { ignoreDuplicates: true }).select('id');
  check(added);
  if (added.data?.length === 0) await changeBreak(id, corrected);
}

export async function changeBreak(id: string, changes: Partial<BreakRow>): Promise<void> {
  if (hasSome(changes)) checkChanged(await supabase.from('school_breaks').update(changes).eq('id', id).select('id'));
}

export async function deleteBreak(id: string): Promise<void> {
  checkChanged(await supabase.from('school_breaks').delete().eq('id', id).select('id'));
}

/** Like addBreak. */
export async function addAnnouncement(id: string, announcement: AnnouncementRow, corrected: Partial<AnnouncementRow> = {}): Promise<void> {
  const added = await supabase.from('announcements').upsert({ id, ...announcement }, { ignoreDuplicates: true }).select('id');
  check(added);
  if (added.data?.length === 0) await changeAnnouncement(id, corrected);
}

export async function changeAnnouncement(id: string, changes: Partial<AnnouncementRow>): Promise<void> {
  if (hasSome(changes)) checkChanged(await supabase.from('announcements').update(changes).eq('id', id).select('id'));
}

export async function deleteAnnouncement(id: string): Promise<void> {
  checkChanged(await supabase.from('announcements').delete().eq('id', id).select('id'));
}

/** Like addBreak. The students come after, with saveOnSchedule. */
export async function addSchedule(id: string, schedule: ScheduleRow, corrected: Partial<ScheduleRow> = {}): Promise<void> {
  const added = await supabase.from('schedules').upsert({ id, ...schedule }, { ignoreDuplicates: true }).select('id');
  check(added);
  if (added.data?.length === 0) await changeSchedule(id, corrected);
}

export async function changeSchedule(id: string, changes: Partial<ScheduleRow>): Promise<void> {
  if (hasSome(changes)) checkChanged(await supabase.from('schedules').update(changes).eq('id', id).select('id'));
}

/** Its students come on every school day again. */
export async function deleteSchedule(id: string): Promise<void> {
  checkChanged(await supabase.from('schedules').delete().eq('id', id).select('id'));
}

const AT_ONCE = 100; // the ids go into the address of the request, which cannot be endless

/** Puts students on a schedule, and takes others off. Whoever was moved to another one meanwhile stays there. */
export async function saveOnSchedule(id: string, { add, remove }: Links): Promise<void> {
  for (let n = 0; n < add.length; n += AT_ONCE) {
    check(await supabase.from('students').update({ schedule_id: id }).in('id', add.slice(n, n + AT_ONCE)));
  }
  for (let n = 0; n < remove.length; n += AT_ONCE) {
    check(await supabase.from('students').update({ schedule_id: null }).eq('schedule_id', id).in('id', remove.slice(n, n + AT_ONCE)));
  }
}

/**
 * For someone who was not a teacher yet when the page was opened. If another admin has made them one since, only
 * the changes are saved: what was not touched, such as "not an admin", must not undo what that admin chose.
 */
export async function makeTeacher(personId: string, staff: StaffRow, changes: Partial<StaffRow>, classes: Links): Promise<void> {
  const added = await supabase.from('staff').upsert({ profile_id: personId, ...staff }, { ignoreDuplicates: true }).select('profile_id');
  check(added);
  await changeStaff(personId, added.data?.length === 0 ? changes : {}, classes);
}

export async function changeStaff(personId: string, changes: Partial<StaffRow>, classes: Links): Promise<void> {
  if (hasSome(changes)) checkChanged(await supabase.from('staff').update(changes).eq('profile_id', personId).select('profile_id'));
  await saveTeachersClasses(personId, classes);
}

async function saveTeachersClasses(personId: string, classes: Links): Promise<void> {
  if (classes.add.length > 0) {
    check(await supabase.from('class_teachers').upsert(classes.add.map((class_id) => ({ class_id, teacher_id: personId })), { ignoreDuplicates: true }));
  }
  if (classes.remove.length > 0) check(await supabase.from('class_teachers').delete().eq('teacher_id', personId).in('class_id', classes.remove));
}

export async function saveChildren(personId: string, children: Links): Promise<void> {
  if (children.add.length > 0) {
    check(await supabase.from('guardians').upsert(children.add.map((student_id) => ({ profile_id: personId, student_id })), { ignoreDuplicates: true }));
  }
  if (children.remove.length > 0) check(await supabase.from('guardians').delete().eq('profile_id', personId).in('student_id', children.remove));
}

export async function addStudent(id: string, student: StudentRow): Promise<void> {
  check(await supabase.from('students').upsert({ id, ...student }));
}

export async function changeStudent(id: string, changes: Partial<StudentRow>): Promise<void> {
  if (hasSome(changes)) checkChanged(await supabase.from('students').update(changes).eq('id', id).select('id'));
}

/** Null brings the student back. */
export async function setLeft(studentId: string, leftOn: Day | null): Promise<void> {
  checkChanged(await supabase.from('students').update({ left_on: leftOn }).eq('id', studentId).select('id'));
}

/** Deletes every record of the student as well. */
export async function deleteStudent(studentId: string): Promise<void> {
  checkChanged(await supabase.from('students').delete().eq('id', studentId).select('id'));
}

export async function saveSettings(changes: Partial<Settings>): Promise<void> {
  if (hasSome(changes)) checkChanged(await supabase.from('school_settings').update(changes).eq('id', true).select('id'));
}
