import { clockText, juzText, type Records, recordsPage } from './records';

const records: Records = {
  school: { school_name: 'Made-up Quran School', school_days: [1, 2, 3, 4, 6] },
  classes: [{ id: 'b', name: 'Class 2' }, { id: 'a', name: 'Class 1' }],
  students: [
    { id: 'yusuf', full_name: 'Yusuf <Example>', class_id: 'a', left_on: null },
    { id: 'aisha', full_name: 'Aisha Example', class_id: 'a', left_on: null },
    { id: 'left', full_name: 'Layla Example', class_id: 'a', left_on: '2027-01-05' },
    { id: 'idris', full_name: 'Idris Example', class_id: 'b', left_on: null },
  ],
  setups: [{ student_id: 'yusuf', lines_per_page: 15, print_name: 'Made-up print', current_juz: 5, surah_order: 'forward' }],
  finished: [1, 2, 3, 4, 30].map((juz) => ({ student_id: 'yusuf', juz })),
  next: [
    { student_id: 'yusuf', kind: 'sabaq', slot: 1, start_surah: 4, start_ayah: 77 },
    { student_id: 'yusuf', kind: 'juz_test', slot: 1, juz: 1, quarters: [1, 2, 3, 4], due_on: '2027-01-09' },
  ],
  attendance: [
    { student_id: 'yusuf', day: '2027-01-04', status: 'late', arrived_at: '08:25:00' },
    { student_id: 'aisha', day: '2027-01-04', status: 'absent', arrived_at: null },
  ],
  lessons: [
    { student_id: 'yusuf', day: '2027-01-04', kind: 'dhor', slot: 2, juz: 3, quarters: [1, 2, 3, 4], lines: null, result: 'fail', note: 'Listen to\nJuz 3', recorded_by: 'kareem' },
    { student_id: 'yusuf', day: '2027-01-04', kind: 'dhor', slot: 1, juz: 2, quarters: [1, 2], lines: null, result: 'good', note: null, recorded_by: 'kareem' },
    { student_id: 'yusuf', day: '2027-01-04', kind: 'sabaq', slot: 1, start_surah: 4, start_ayah: 75, end_surah: 4, end_ayah: 76, lines: 6, result: 'mistakes', note: null, recorded_by: null },
  ],
  staff: [{ profile_id: 'kareem', display_name: 'Ustadh Kareem' }],
};
const page = (from: string, to: string) => recordsPage(records, { from, to }, 'now');
const captions = (html: string) => [...html.matchAll(/<caption>(.*?)<\/caption>/g)].map(([, text]) => text);

test('everything that the book needs about a day is there', () => {
  const html = page('2027-01-04', '2027-01-04');
  expect(html).toContain(
    '<tr><th scope="row">Yusuf &lt;Example&gt;</th><td>Late, 8:25 am</td><td>An-Nisa 75 to 76, 6 lines. Mistakes</td><td></td><td>Dhor 1: First half of Juz 2. Good<br>Dhor 2: Juz 3. Fail</td><td></td><td>Ustadh Kareem: Listen to<br>Juz 3</td></tr>',
  );
  expect(html).toContain('<tr><th scope="row">Aisha Example</th><td>Absent</td>');
});

test('so is where each student goes on', () => {
  const html = page('2027-01-04', '2027-01-04');
  expect(html).toContain('<td>15 lines a page, Made-up print</td><td>Juz 5</td><td>Juz 1 to 4, 30</td><td>From An-Nisa 77</td><td></td><td></td><td>Juz 1, Saturday 9 January</td>');
  expect(html).toContain('<th scope="row">Aisha Example</th><td>Not set up yet</td>');
});

test('each class has its school days, in order, and no day without school', () => {
  // Friday and Sunday are no school days, and nothing was recorded on them.
  const days = ['Where each student is', 'Monday 4 January 2027', 'Tuesday 5 January 2027', 'Wednesday 6 January 2027', 'Thursday 7 January 2027', 'Saturday 9 January 2027'];
  expect(captions(page('2027-01-04', '2027-01-10'))).toEqual([...days, ...days]);
  expect([...page('2027-01-04', '2027-01-10').matchAll(/<h1>(.*?)<\/h1>/g)].map(([, name]) => name)).toEqual(['Class 1', 'Class 2']);
});

test('a student who has left is there until that day', () => {
  expect(page('2027-01-04', '2027-01-04').match(/Layla/g)).toHaveLength(1); // the day, and not "where each student is"
  expect(page('2027-01-05', '2027-01-05')).not.toContain('Layla');
});

test('times and juz are in the words of the app', () => {
  expect(['00:05:00', '11:59', '12:00', '15:30'].map(clockText)).toEqual(['12:05 am', '11:59 am', '12:00 pm', '3:30 pm']);
  expect([[], [30], [30, 2, 1], [1, 3, 4, 5]].map(juzText)).toEqual(['None', 'Juz 30', 'Juz 1 to 2, 30', 'Juz 1, 3 to 5']);
});
