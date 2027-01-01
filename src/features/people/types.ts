// What the Manage screens are given: the whole school, for admins only. The names are the database's
// own column names.

import type { Day } from '@/lib/dates';

import type { Details, Staff } from '../../../supabase/functions/_shared/people';

export type { Details, NewPerson, Staff } from '../../../supabase/functions/_shared/people';

export type ManagedClass = { id: string; name: string };

/** What the students take at the online school, such as math. "School class" on the screens, because a class is a Quran class. */
export type Course = { id: string; name: string; student_ids: string[] };

/** What an admin enters about a school break. A break of one day has the same day twice. */
export type BreakRow = { name: string; starts_on: Day; ends_on: Day };

export type SchoolBreak = BreakRow & { id: string };

/** What an admin enters about a schedule, such as "Quran only". 1 is Monday. It starts at a time such as "11:00:00". */
export type ScheduleRow = { name: string; days: number[]; starts_at: string };

export type Schedule = ScheduleRow & { id: string };

/** What an admin writes to parents. Without classes it is for everyone. */
export type AnnouncementRow = { text: string; class_ids: string[] | null };

export type Announcement = AnnouncementRow & { id: string; posted_on: Day };

/** What an admin enters about a student. Without a schedule, they come on every school day. */
export type StudentRow = { full_name: string; class_id: string; schedule_id: string | null };

export type ManagedStudent = StudentRow & { id: string; left_on: Day | null };

/** What the database keeps about someone who works at the school, apart from their classes. */
export type StaffRow = Omit<Staff, 'class_ids'> & { is_active: boolean };

export type Person = Details & {
  id: string;
  /** Null for someone who is only a parent. */
  staff: (Staff & { is_active: boolean }) | null;
  child_ids: string[];
  /** Whether a phone of theirs gets the app's messages. */
  messages_on: boolean;
};

export type Settings = {
  school_name: string;
  time_zone: string;
  /** 1 is Monday. */
  school_days: number[];
  /** When the school starts, for everyone without a schedule. Such as "08:00:00". */
  starts_at: string;
  /** Such as "17:00:00". */
  daily_message_at: string;
  absence_alert_minutes: number;
  study_days_per_year: number;
};

export type Everyone = {
  /** The admin who is looking. */
  me: string;
  settings: Settings;
  classes: ManagedClass[];
  students: ManagedStudent[];
  courses: Course[];
  /** In the order of the calendar. */
  breaks: SchoolBreak[];
  schedules: Schedule[];
  /** The latest first. */
  announcements: Announcement[];
  people: Person[];
};
