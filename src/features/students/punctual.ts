// How often a student was late or absent in the last four weeks, for the student page. Section 17 of docs/SPEC.md.

import { type Attended, type AttendanceStatus, withArrival } from '@/features/attendance/status';
import { fullDate } from '@/features/children/days';
import type { Day } from '@/lib/dates';

const WORDS: [AttendanceStatus, string][] = [
  ['present', 'on time'],
  ['late', 'late'],
  ['absent', 'absent'],
  ['excused', 'excused'],
];

/** "Of 12 days: 9 on time, 2 late, 1 absent", with the days on which the student was late. Null without any attendance. */
export function punctuality(attendance: readonly Attended[], today: Day): { text: string; late: { day: Day; text: string }[] } | null {
  if (attendance.length === 0) return null;
  const counts = WORDS.flatMap(([status, word]) => {
    const days = attendance.filter((one) => one.status === status).length;
    return days > 0 ? [`${days} ${word}`] : [];
  });
  return {
    text: `Of ${attendance.length === 1 ? '1 day' : `${attendance.length} days`}: ${counts.join(', ')}`,
    late: attendance
      .filter(({ status }) => status === 'late')
      .sort((a, b) => b.day.localeCompare(a.day))
      .map(({ day, arrived_at }) => ({ day, text: withArrival(fullDate(day, today), arrived_at) })),
  };
}
