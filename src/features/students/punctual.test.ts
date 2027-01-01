import type { Attended } from '@/features/attendance/status';

import { punctuality } from './punctual';

const on = (day: string, status: Attended['status'], arrived_at: string | null = null): Attended => ({ day, status, arrived_at });

test('counts each kind of day, and names the late ones, the latest first', () => {
  const attendance = [on('2026-12-21', 'late', '08:25:00'), on('2026-12-22', 'present'), on('2026-12-23', 'present'), on('2026-12-24', 'absent'), on('2026-12-28', 'late')];
  expect(punctuality(attendance, '2026-12-30')).toEqual({
    text: 'Of 5 days: 2 on time, 2 late, 1 absent',
    late: [
      { day: '2026-12-28', text: 'Monday 28 December' },
      { day: '2026-12-21', text: 'Monday 21 December, arrived at 8:25 am' },
    ],
  });
});

test('says nothing of what did not happen', () => {
  expect(punctuality([on('2026-12-28', 'excused')], '2026-12-30')).toEqual({ text: 'Of 1 day: 1 excused', late: [] });
  expect(punctuality([], '2026-12-30')).toBeNull();
});
