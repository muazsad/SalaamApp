// How much work each screen gives the database, with 60 students in a class and a school year of lessons (section 20
// of docs/SPEC.md). `npm run speed:test` loads that school first, if it is not there yet, next to the made-up one.
// It needs the running local stack.
//
// It does not look at a clock, because that would fail by chance on a busy computer. It counts the pages of 8 kB that
// the database looks at, which are the same every time. A missing index, or an access rule that is asked about
// every row, multiplies them. Each limit is about three times what it takes now.
import { createClient } from '@supabase/supabase-js';

import * as absences from '@/features/absences/api';
import { getAnnouncements } from '@/features/announcements/api';
import * as attendance from '@/features/attendance/api';
import { getMe, getUserId, signOut } from '@/features/auth/api';
import * as children from '@/features/children/api';
import { mondayOf, sundayOf } from '@/features/children/days';
import { firstWeek } from '@/features/children/progress';
import * as grades from '@/features/grades/api';
import { getEveryone } from '@/features/people/api';
import * as lessons from '@/features/recitations/api';
import { paceStarts } from '@/features/recitations/pace';
import * as students from '@/features/students/api';
import { getToday } from '@/features/summary/api';
import { getWarnings } from '@/features/warnings/api';
import { addDays, schoolToday } from '@/lib/dates';
import { newId } from '@/lib/newId';
import type { Database } from '@/types/database';

import { runSender } from '../functions/send-messages/run';
import { signIn } from './live';

// See jest-environment.js.
const { realFetch, runProgram } = globalThis as unknown as { realFetch: typeof fetch; runProgram: (name: string, args: string[], input?: string) => string };
const sql = (command: string) =>
  runProgram('docker', ['exec', '-i', 'supabase_db_controlpad', 'psql', '-U', 'postgres', '-qAt', '-v', 'ON_ERROR_STOP=1'], command);

const ZONE = 'America/New_York';
const today = schoolToday(ZONE);
const lastWeek = addDays(mondayOf(today), -7);
/** As in supabase/speed/big-school.sql: 3 is a class, 5 a student and 6 a school class. */
const id = (what: number, n: number) => `00000000-0000-4000-9000-${String(what).padStart(2, '0')}${String(n).padStart(10, '0')}`;
const CLASS_OF_60 = id(3, 1);
const STUDENT = id(5, 30);
const CHILD = id(5, 1);
const classDay = { classId: CLASS_OF_60, day: today, today, timeZone: ZONE };
const everyClass = async () => (await students.getSchool()).classes.map((one) => one.id);

/** What the app loads for a screen, and the most it may take: requests, kB before they are packed, and pages. */
type Screen = [name: string, open: () => Promise<unknown>, most: { requests: number; kB: number; pages: number }];

const TEACHER: Screen[] = [
  ['who is signed in', async () => getMe((await getUserId())!), { requests: 2, kB: 2, pages: 200 }],
  ['the class list', () => lessons.getClassDay(classDay), { requests: 3, kB: 300, pages: 30_000 }],
  ['the class list of an earlier day', () => lessons.getClassDay({ ...classDay, day: addDays(today, -100) }), { requests: 3, kB: 350, pages: 30_000 }],
  ['one student, after a save', () => lessons.getClassDay(classDay, STUDENT), { requests: 3, kB: 15, pages: 800 }],
  ['the attendance', () => attendance.getRoll(CLASS_OF_60, today), { requests: 2, kB: 30, pages: 1_100 }],
  ['saving the attendance', saveEveryone, { requests: 2, kB: 2, pages: 3_000 }],
  ['the students', () => students.getStudents([CLASS_OF_60], today, ZONE), { requests: 1, kB: 30, pages: 2_000 }],
  ['a student page', () => openStudent(), { requests: 10, kB: 80, pages: 1_800 }],
  ['saving a grade', () => grades.saveGrade({ studentId: STUDENT, courseId: id(6, 1), changes: { grade: 80 } }, newId()), { requests: 1, kB: 2, pages: 1_200 }],
];
const ADMIN: Screen[] = [
  ['the class list', () => lessons.getClassDay(classDay), { requests: 3, kB: 300, pages: 30_000 }],
  ['all students', async () => students.getStudents(await everyClass(), today, ZONE), { requests: 4, kB: 80, pages: 6_000 }],
  ['a student page', () => openStudent(), { requests: 10, kB: 80, pages: 1_300 }],
  ['the summary: what is still to enter', () => getToday(today), { requests: 2, kB: 10, pages: 5_000 }],
  ['the summary: reported absences', () => absences.getSchoolReports(today), { requests: 1, kB: 15, pages: 600 }],
  ['the summary: early warnings', getWarnings, { requests: 1, kB: 25, pages: 45_000 }],
  ['the summary: grades under 70', grades.getLowGrades, { requests: 1, kB: 60, pages: 11_000 }],
  ['every page under Manage', getEveryone, { requests: 8, kB: 400, pages: 4_000 }],
];
const PARENT: Screen[] = [
  ['the children', children.getParentHome, { requests: 2, kB: 3, pages: 300 }],
  ['the daily record', () => Promise.all([children.getWeek(CHILD, lastWeek, sundayOf(lastWeek)), children.getNext(CHILD)]), { requests: 4, kB: 15, pages: 300 }],
  ['reports and announcements', () => Promise.all([absences.getReports(CHILD, today), getAnnouncements()]), { requests: 2, kB: 40, pages: 1_300 }],
  ['the progress', () => children.getProgress(CHILD, firstWeek(today)), { requests: 5, kB: 15, pages: 600 }],
  ['when a juz was last heard', () => children.getLastHeard(CHILD, 1), { requests: 1, kB: 1, pages: 100 }],
  ['the grades', () => grades.getCourses(CHILD), { requests: 1, kB: 60, pages: 1_300 }],
];

function openStudent() {
  return Promise.all([
    students.getDetails(STUDENT, paceStarts(today)),
    students.getWeek(STUDENT, lastWeek, sundayOf(lastWeek)),
    grades.getCourses(STUDENT),
  ]);
}

function saveEveryone() {
  const ids = Array.from({ length: 60 }, (_, n) => id(5, n + 1));
  return attendance.saveAttendance(today, { assumedPresent: ids.slice(5), assumedAway: [], marked: ids.slice(0, 5).map((one) => ({ id: one, status: 'present' })) });
}

let answers: { address: string; size: number; rows: number }[] = [];
const MOST_ROWS = 1000; // what the API gives at once, without a word about the rest

/** The longest list in an answer, also inside its rows. */
const longest = (value: unknown): number =>
  value !== null && typeof value === 'object' ? Math.max(Array.isArray(value) ? value.length : 0, ...Object.values(value).map(longest)) : 0;

const pagesSoFar = () =>
  Number(sql(`select coalesce(sum(shared_blks_hit + shared_blks_read), 0) from extensions.pg_stat_statements join pg_roles r on r.oid = userid where r.rolname in ('authenticated', 'service_role')`));

/** The least of three times: on its first questions, a connection also reads what the tables look like. */
async function measure(open: () => Promise<unknown>) {
  let pages = Infinity;
  for (let n = 0; n < 3; n++) {
    answers = [];
    const before = pagesSoFar();
    await open();
    pages = Math.min(pages, pagesSoFar() - before);
  }
  return { requests: answers.length, kB: Math.ceil(answers.reduce((sum, { size }) => sum + size, 0) / 1000), pages };
}

const table: string[] = [];
const note = (name: string, { requests, kB, pages }: Awaited<ReturnType<typeof measure>>) =>
  table.push(`${name.padEnd(50)}${String(requests).padStart(3)} requests${String(kB).padStart(5)} kB${String(pages).padStart(7)} pages`);

jest.setTimeout(60_000);
beforeAll(() => {
  if (sql(`select count(*) from public.classes where name = 'Class of 60'`) === '0') runProgram('node', ['scripts/big-school.mjs']);
  globalThis.fetch = async (address, options) => {
    const response = await realFetch(address, options);
    const text = await response.clone().text();
    answers.push({ address: String(address), size: text.length, rows: text === '' ? 0 : longest(JSON.parse(text)) });
    return response;
  };
});
afterAll(async () => {
  await signOut();
  process.stdout.write(`${table.join('\n')}\n`);
});

describe.each([['a teacher', 'speed-teacher@example.com', TEACHER], ['an admin', 'admin@example.com', ADMIN], ['a parent', 'speed-parent@example.com', PARENT]])('%s', (who, email, screens) => {
  beforeAll(() => signIn(email));

  test.each(screens)('%s', async (name, open, most) => {
    const took = await measure(open);
    note(`${who}: ${name}`, took);
    expect(took.requests).toBeLessThanOrEqual(most.requests);
    expect(took.kB).toBeLessThanOrEqual(most.kB);
    expect(took.pages).toBeLessThanOrEqual(most.pages);
    expect(answers.filter(({ rows }) => rows >= MOST_ROWS)).toEqual([]);
  });
});

test('the sender, in the minutes after the message time', async () => {
  const server = createClient<Database>(process.env.EXPO_PUBLIC_SUPABASE_URL ?? '', process.env.LOCAL_SECRET_KEY ?? '', { auth: { persistSession: false } });
  // A service that takes everything. No phone is reached, and no stand-in is needed.
  const push = { send: async (messages: readonly unknown[]) => messages.map(() => ({ status: 'accepted' as const, ticket: newId() })), receipts: async () => new Map<string, string | null>() };
  const evening = new Date(`${today}T22:30:00Z`); // after five, in summer and in winter
  sql(`delete from public.messages where kind = 'daily_record' and day = '${today}'`); // from the last time this ran
  const first = await runSender({ server, push, now: evening });
  expect(first.failed).toEqual([]);
  expect(first.done.queued).toBeGreaterThan(100);
  // From then until midnight it looks every minute, and finds nothing new.
  const took = await measure(() => runSender({ server, push, now: evening }));
  note('the sender: a minute without news', took);
  expect(took.pages).toBeLessThanOrEqual(1_500);
});
