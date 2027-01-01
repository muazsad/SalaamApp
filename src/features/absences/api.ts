// Reports of an absence. Everyone who may see a student can read them. Three database functions write them, and
// decide who may: a parent of the child reports and takes back, and an admin decides. All three can be sent again
// without harm, because an answer can get lost on the way back.

import type { Day } from '@/lib/dates';
import { rows, supabase } from '@/lib/supabase';

import { AlreadyDecided, AlreadyReported, NotAllowed, TakenBack, WrongDay } from './problems';
import type { Report, ReportRow, ReportStatus, SchoolReport } from './types';

const PROBLEMS: Record<string, new (message: string) => Error> = {
  '42501': NotAllowed,
  '22023': WrongDay,
  P0002: TakenBack,
  CP003: AlreadyReported, // migration 0015
  CP004: AlreadyDecided,
};

/** Fails when the database refused, or when no answer came. */
async function done(request: PromiseLike<{ error: (Error & { code?: string }) | null }>): Promise<void> {
  const { error } = await request;
  if (!error) return;
  const Problem = PROBLEMS[error.code ?? ''];
  throw Problem ? new Problem(error.message) : error;
}

/** Those for today and later. */
export async function getReports(childId: string, today: Day): Promise<Report[]> {
  return rows(
    await supabase.from('absence_reports').select('id, first_day, last_day, reason, status').eq('student_id', childId).gte('last_day', today).order('first_day'),
  );
}

/** With the same id again it is the same report, as it was sent last. */
export const reportAbsence = (id: string, childId: string, { first_day, last_day, reason }: ReportRow): Promise<void> =>
  done(supabase.rpc('report_absence', { p_id: id, p_student_id: childId, p_first_day: first_day, p_last_day: last_day, p_reason: reason }));

export const takeBackAbsence = (id: string): Promise<void> => done(supabase.rpc('take_back_absence', { p_id: id }));

/** For an admin: every report that waits, and those for today and later. */
export async function getSchoolReports(today: Day): Promise<SchoolReport[]> {
  const reports = rows(
    await supabase
      .from('absence_reports')
      .select('id, student_id, first_day, last_day, reason, status, parent:profiles!absence_reports_reported_by_fkey(full_name)')
      .or(`status.eq.waiting,last_day.gte.${today}`)
      .order('first_day')
      .order('reported_at'),
  );
  return reports.map(({ parent, ...report }) => ({ ...report, reported_by: parent?.full_name ?? null }));
}

/** `seen` is the decision on the screen. When someone else has changed it meanwhile, nothing is saved. */
export const decideAbsence = (id: string, seen: ReportStatus, to: Exclude<ReportStatus, 'waiting'>): Promise<void> =>
  done(supabase.rpc('decide_absence', { p_id: id, p_from: seen, p_to: to }));
