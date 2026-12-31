// The daily message to parents: its words, and when it may go out.
import { schoolClock, schoolToday, weekday } from '@/lib/dates';

import { describeDay, type LessonOfDay } from '../../../supabase/functions/_shared/describe';
import { isDailyRecordDue, isQuiet } from '../../../supabase/functions/_shared/messages';
import { SURAH_NAMES } from '../../../supabase/functions/_shared/surah-names';

const lesson = (rest: Partial<LessonOfDay> & Pick<LessonOfDay, 'kind'>): LessonOfDay => ({ slot: 1, result: 'good', note: null, teacher: 'Ustadh Kareem', ...rest });
const SABAQ = lesson({ kind: 'sabaq', start_surah: 4, start_ayah: 75, end_surah: 4, end_ayah: 76 });
const DHOR = lesson({ kind: 'dhor', juz: 2, quarters: [1, 2], result: 'fail' });

test('the example in section 5 of the spec, word for word', () => {
  const lessons = [
    lesson({ kind: 'dhor', slot: 2, juz: 3, quarters: [1, 2, 3, 4] }),
    { ...DHOR, note: 'Fluent sabaq today. Please listen to the first half of Juz 2 at home tonight.' },
    lesson({ kind: 'sabaq_para', juz: 5, page_from: 82, page_to: 89, result: 'mistakes' }),
    SABAQ,
  ];
  expect(describeDay(lessons, SURAH_NAMES)).toBe(
    [
      'Sabaq: An-Nisa 75 to 76. Good',
      'Sabaq para: Juz 5, pages 82 to 89. Passed with mistakes',
      'Dhor 1: First half of Juz 2. To repeat',
      'Dhor 2: Juz 3. Good',
      'Ustadh Kareem: Fluent sabaq today. Please listen to the first half of Juz 2 at home tonight.',
    ].join('\n'),
  );
});

test('each note has its own line with its own teacher, also when the teacher typed several lines', () => {
  const lessons = [{ ...SABAQ, note: 'Very good.\n\nKeep going.' }, { ...DHOR, note: 'Slowly.', teacher: null }];
  expect(describeDay(lessons, SURAH_NAMES).split('\n').slice(2)).toEqual(['Ustadh Kareem: Very good. Keep going.', 'Teacher: Slowly.']);
});

test('one dhor has no number, and a juz test is named', () => {
  expect(describeDay([lesson({ kind: 'juz_test', juz: 5, quarters: [1, 2, 3, 4] }), DHOR], SURAH_NAMES)).toBe('Dhor: First half of Juz 2. To repeat\nJuz test: Juz 5. Good');
});

test('a mistake count that got in by accident is not in the message', () => {
  const counted = { ...SABAQ, mistakes: 987, recitation_mistakes: { mistakes: 987 } };
  expect(describeDay([counted], SURAH_NAMES)).not.toContain('987');
});

describe('when the daily message is due', () => {
  const dueAt = (now: string, daily_message_at = '17:00:00', school_days = [1, 2, 3, 4, 6, 7]) => {
    const moment = new Date(now);
    const today = schoolToday('America/New_York', moment);
    return isDailyRecordDue({ school_days, daily_message_at }, weekday(today), schoolClock('America/New_York', moment));
  };
  test.each([
    ['a minute before, in winter', '2027-01-06T21:59:59Z', false],
    ['on time, in winter', '2027-01-06T22:00:00Z', true],
    ['on time, in summer', '2027-07-07T21:00:00Z', true],
    ['late at night, still the same day', '2027-01-07T04:59:00Z', true],
    ['just after midnight', '2027-01-07T05:00:00Z', false],
    ['a minute before, on the day the clocks go forward', '2027-03-14T20:59:59Z', false],
    ['on time, on the day the clocks go forward', '2027-03-14T21:00:00Z', true],
    ['an hour early, on the day the clocks go back', '2027-11-07T21:00:00Z', false],
    ['on time, on the day the clocks go back', '2027-11-07T22:00:00Z', true],
  ])('%s', (_, now, due) => expect(dueAt(now)).toBe(due));

  test('a time that the clock jumps over counts as reached right after the jump', () => {
    expect([dueAt('2027-03-14T06:59:59Z', '02:30:00'), dueAt('2027-03-14T07:00:00Z', '02:30:00')]).toEqual([false, true]);
  });
  test('never on a day off school', () => {
    expect([dueAt('2027-01-08T22:00:00Z'), dueAt('2027-01-10T22:00:00Z', '17:00:00', [1, 2, 3, 4, 6])]).toEqual([false, false]); // Friday, Sunday
  });
});

test('records are quiet when the last change is 15 minutes old', () => {
  const now = new Date('2027-01-06T22:00:00Z');
  expect(isQuiet([{ updated_at: '2027-01-06T21:45:00+00:00' }, { updated_at: '2027-01-06T15:00:00-05:00' }], now)).toBe(true);
  expect(isQuiet([{ updated_at: '2027-01-06T21:45:01+00:00' }, { updated_at: '2027-01-06T15:00:00-05:00' }], now)).toBe(false);
});
