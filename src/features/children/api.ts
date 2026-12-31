// What a parent reads about their own children. The rules in the database decide what comes back.
//
// Two things to keep:
// - Ask only for the children this person is a parent of. A teacher or an admin who is also a parent
//   may read many more students, and the parent view must not show those.
// - Never ask for `recitation_mistakes`, and always name the columns. The database refuses the counts
//   to parents, but not to a teacher whose own child is in their class.
// `npm run parent:test` checks both, in what the server really sends.

import { getUserId } from '@/features/auth/api';
import type { Day } from '@/lib/dates';
import { supabase } from '@/lib/supabase';

import type { Next, ParentHome, Progress, Week } from './types';

const PORTION = 'kind, juz, start_surah, start_ayah, end_surah, end_ayah, ends_partway, page_from, page_to, quarters';
const NEXT = 'kind, slot, juz, start_surah, start_ayah, end_surah, end_ayah, page_from, page_to, quarters, is_repeat, due_on';

/** Gives the rows, or fails the way TanStack Query expects. */
function rows<T>({ data, error }: { data: T; error: Error | null }): NonNullable<T> {
  if (error) throw error;
  if (data == null) throw new Error('The server sent nothing.');
  return data;
}

export async function getParentHome(): Promise<ParentHome> {
  const parentId = await getUserId();
  if (parentId === null) throw new Error('Nobody is signed in.');
  const [settings, links] = await Promise.all([
    supabase.from('school_settings').select('time_zone, school_days').single(),
    supabase
      .from('guardians')
      .select('student:students(id, full_name, left_on, recitations(day), attendance(day))')
      .eq('profile_id', parentId)
      .order('day', { referencedTable: 'student.recitations', ascending: false })
      .limit(1, { referencedTable: 'student.recitations' })
      .in('student.attendance.status', ['absent', 'excused'])
      .order('day', { referencedTable: 'student.attendance', ascending: false })
      .limit(1, { referencedTable: 'student.attendance' }),
  ]);
  const children = rows(links).map(({ student: { recitations, attendance, ...child } }) => ({
    ...child,
    latest: [...recitations, ...attendance].map(({ day }) => day).sort().at(-1) ?? null,
  }));
  // Children who have left come last. Their past days can still be read.
  children.sort((a, b) => Number(a.left_on !== null) - Number(b.left_on !== null) || a.full_name.localeCompare(b.full_name));
  return { ...rows(settings), children };
}

/** Everything recorded from one day to another. Both days are included. */
export async function getWeek(childId: string, from: Day, to: Day): Promise<Week> {
  const [recitations, attendance, staff] = await Promise.all([
    supabase
      .from('recitations')
      .select(`id, day, slot, result, note, recorded_by, ${PORTION}`)
      .eq('student_id', childId)
      .gte('day', from)
      .lte('day', to),
    supabase.from('attendance').select('day, status').eq('student_id', childId).gte('day', from).lte('day', to),
    // Asked for apart from the recitations: parents cannot read the profiles that lie between them.
    supabase.from('staff').select('profile_id, display_name'),
  ]);
  const names = new Map(rows(staff).map(({ profile_id, display_name }) => [profile_id, display_name]));
  return {
    lessons: rows(recitations).map(({ recorded_by, ...lesson }) => ({
      ...lesson,
      teacher: (recorded_by !== null && names.get(recorded_by)) || null,
    })),
    attendance: rows(attendance),
  };
}

/** What is set as next now, including a booked juz test. */
export async function getNext(childId: string): Promise<Next[]> {
  return rows(await supabase.from('next_portions').select(NEXT).eq('student_id', childId));
}

export async function getProgress(childId: string, sabaqsSince: Day): Promise<Progress> {
  const [setup, finished, tests, booked, sabaqs] = await Promise.all([
    supabase.from('student_setup').select('current_juz').eq('student_id', childId).maybeSingle(),
    supabase.from('finished_juz').select('juz, finished_on').eq('student_id', childId),
    supabase
      .from('recitations')
      .select(`id, day, result, ${PORTION}`)
      .eq('student_id', childId)
      .eq('kind', 'juz_test')
      .order('day', { ascending: false }),
    supabase.from('next_portions').select(NEXT).eq('student_id', childId).eq('kind', 'juz_test').maybeSingle(),
    supabase
      .from('recitations')
      .select('day, lines, result')
      .eq('student_id', childId)
      .eq('kind', 'sabaq')
      .gte('day', sabaqsSince),
  ]);
  // These two may be missing: a new student has no set-up, and most have no test booked.
  if (setup.error) throw setup.error;
  if (booked.error) throw booked.error;
  return {
    current_juz: setup.data?.current_juz ?? null,
    finished: rows(finished),
    tests: rows(tests),
    booked: booked.data,
    sabaqs: rows(sabaqs),
  };
}

/** The last day this juz was heard, in a dhor or a test. */
export async function getLastHeard(childId: string, juz: number): Promise<Day | null> {
  const { data, error } = await supabase
    .from('recitations')
    .select('day')
    .eq('student_id', childId)
    .eq('juz', juz)
    .in('kind', ['dhor', 'juz_test'])
    .order('day', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.day ?? null;
}
