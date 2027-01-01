// Writes the app's records into a page to print, so that the school can go on in the paper book (section 24 of
// docs/SPEC.md, and docs/pilot/pages/back-to-paper.html). It only reads. Everyone's names are in the page: print it,
// then delete it. It goes to records/, which git ignores.
//   npm run records                                       the last seven days
//   npm run records -- --from 2027-01-04 --to 2027-01-08
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { createClient } from '@supabase/supabase-js';

import { addDays, dayText, schoolClock, schoolToday } from '../supabase/functions/_shared/dates.ts';
import { clockText, recordsPage } from './pilot/records.ts';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const PAGE = 1000; // the server cuts a longer list off without a word, so ask until there is no more

const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
const { values } = parseArgs({ options: { from: { type: 'string' }, to: { type: 'string' } } });

async function main() {
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY must be in .env.admin.local. docs/pilot/setup.md says how.');
  const server = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

  /** Every row, in an order that stays the same from one request to the next. */
  async function all(table, columns, order, narrow = (query) => query) {
    const rows = [];
    for (;;) {
      let query = narrow(server.from(table).select(columns));
      for (const column of order) query = query.order(column);
      const { data, error } = await query.range(rows.length, rows.length + PAGE - 1);
      if (error) throw new Error(`Could not read ${table}: ${error.message}`);
      rows.push(...data);
      if (data.length < PAGE) return rows;
    }
  }

  const [school] = await all('school_settings', 'school_name, time_zone, school_days', ['id']);
  if (!school) throw new Error('This database has no school yet.');
  const today = schoolToday(school.time_zone);
  const to = values.to ?? today;
  const from = values.from ?? addDays(to, -6);
  if (!DAY.test(from) || !DAY.test(to) || from > to) throw new Error('Write the days as 2027-01-04, the earlier one after --from.');
  const inRange = (query) => query.gte('day', from).lte('day', to);

  const [classes, students, setups, finished, next, attendance, lessons, staff] = await Promise.all([
    all('classes', 'id, name', ['id']),
    all('students', 'id, full_name, class_id, left_on', ['id']),
    all('student_setup', 'student_id, lines_per_page, print_name, current_juz, surah_order', ['student_id']),
    all('finished_juz', 'student_id, juz', ['student_id', 'juz']),
    all('next_portions', 'student_id, kind, slot, juz, start_surah, start_ayah, end_surah, end_ayah, page_from, page_to, quarters, is_repeat, due_on', ['student_id', 'kind', 'slot']),
    all('attendance', 'student_id, day, status, arrived_at', ['student_id', 'day'], inRange),
    all('recitations', 'student_id, day, kind, slot, juz, start_surah, start_ayah, end_surah, end_ayah, ends_partway, lines, page_from, page_to, quarters, result, note, recorded_by', ['id'], inRange),
    all('staff', 'profile_id, display_name', ['profile_id']),
  ]);

  const page = recordsPage({ school, classes, students, setups, finished, next, attendance, lessons, staff }, { from, to }, `${dayText(today)} ${today.slice(0, 4)} at ${clockText(schoolClock(school.time_zone))}`);
  const file = `records/${from} to ${to}.html`;
  mkdirSync('records', { recursive: true });
  writeFileSync(file, page, { mode: 0o600 });
  chmodSync(file, 0o600); // also when it was there already
  console.log(`Done: ${lessons.length} parts of lessons and ${attendance.length} marks of attendance, from ${from} to ${to}.
Open "${file}" in a browser and print it. Then delete it, because every student's name is in it.`);
}

try {
  await main();
} catch (error) {
  console.error(`${error.message}\n`);
  process.exitCode = 1;
}
