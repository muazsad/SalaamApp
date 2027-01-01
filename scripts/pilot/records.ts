// The app's records on paper, for the book (section 24 of docs/SPEC.md): what was recorded on each day, and where each
// student is. Never mistake counts, because parents see the book, and never why a student was away.
import { addDays, type Day, dayText, weekday } from '../../supabase/functions/_shared/dates.ts';
import { describeNext, describePortion, inOrder, nameOf, type NextPortion, type Portion, RESULT_WORDS, type Result } from '../../supabase/functions/_shared/describe.ts';
import { SURAH_NAMES } from '../../supabase/functions/_shared/surah-names.ts';

type OfStudent = { student_id: string };
export type Records = {
  school: { school_name: string; school_days: number[] };
  classes: { id: string; name: string }[];
  students: { id: string; full_name: string; class_id: string; left_on: Day | null }[];
  setups: (OfStudent & { lines_per_page: number | null; print_name: string | null; current_juz: number; surah_order: 'forward' | 'backward' })[];
  finished: (OfStudent & { juz: number })[];
  next: (OfStudent & NextPortion & { slot: number })[];
  attendance: (OfStudent & { day: Day; status: 'present' | 'late' | 'absent' | 'excused'; arrived_at: string | null })[];
  lessons: (OfStudent & Portion & { day: Day; slot: number; lines: number | null; result: Result; note: string | null; recorded_by: string | null })[];
  staff: { profile_id: string; display_name: string }[];
};
type Range = { from: Day; to: Day };
type Row = { name: string; cells: string[] };

const STATUS = { present: 'Present', late: 'Late', absent: 'Absent', excused: 'Excused' };
const PART_COLUMNS = ['sabaq', 'sabaq_para', 'dhor', 'juz_test'] as const;

const escaped = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const byName = (a: { full_name: string }, b: { full_name: string }) => a.full_name.localeCompare(b.full_name);
const daysOf = ({ from, to }: Range) => {
  const days: Day[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
  return days;
};

/** "8:25 am" */
export const clockText = (time: string): string => {
  const [hours, minutes] = time.split(':');
  return `${Number(hours) % 12 || 12}:${minutes} ${Number(hours) < 12 ? 'am' : 'pm'}`;
};

/** "Juz 1 to 4, 30" */
export function juzText(juz: readonly number[]): string {
  const sorted = [...juz].sort((a, b) => a - b);
  const runs: number[][] = [];
  for (const one of sorted) {
    const last = runs.at(-1);
    if (last && last.at(-1) === one - 1) last.push(one);
    else runs.push([one]);
  }
  return runs.length === 0 ? 'None' : `Juz ${runs.map((run) => (run.length === 1 ? run[0] : `${run[0]} to ${run.at(-1)}`)).join(', ')}`;
}

function dayRows(records: Records, classId: string, day: Day): Row[] {
  const lessons = records.lessons.filter((lesson) => lesson.day === day);
  const marks = new Map(records.attendance.filter((one) => one.day === day).map((one) => [one.student_id, one]));
  return records.students
    .filter(({ class_id }) => class_id === classId)
    .filter(({ id, left_on }) => left_on === null || left_on > day || marks.has(id) || lessons.some((one) => one.student_id === id))
    .sort(byName)
    .map(({ id, full_name }) => {
      const mark = marks.get(id);
      const own = lessons.filter(({ student_id }) => student_id === id).sort(inOrder);
      const line = (lesson: (typeof own)[number]) => {
        const two = own.filter(({ kind }) => kind === lesson.kind).length > 1 || lesson.slot > 1;
        const lines = lesson.lines === null ? '' : `, ${lesson.lines} ${lesson.lines === 1 ? 'line' : 'lines'}`;
        return `${two ? `${nameOf(lesson, own)}: ` : ''}${describePortion(lesson, SURAH_NAMES)}${lines}. ${RESULT_WORDS[lesson.result].teachers}`;
      };
      const notes = own.flatMap(({ note, recorded_by }) =>
        note === null ? [] : [`${records.staff.find(({ profile_id }) => profile_id === recorded_by)?.display_name ?? 'Teacher'}: ${note}`],
      );
      return {
        name: full_name,
        cells: [
          mark ? STATUS[mark.status] + (mark.arrived_at ? `, ${clockText(mark.arrived_at)}` : '') : '',
          ...PART_COLUMNS.map((kind) => own.filter((lesson) => lesson.kind === kind).map(line).join('\n')),
          notes.join('\n'),
        ],
      };
    });
}

function studentRows(records: Records, classId: string): Row[] {
  return records.students
    .filter(({ class_id, left_on }) => class_id === classId && left_on === null)
    .sort(byName)
    .map(({ id, full_name }) => {
      const setup = records.setups.find(({ student_id }) => student_id === id);
      const next = records.next.filter(({ student_id }) => student_id === id).sort(inOrder);
      const nextOf = (kind: (typeof PART_COLUMNS)[number]) =>
        next
          .filter((one) => one.kind === kind)
          .map((one) => describeNext(one, SURAH_NAMES) + (one.due_on ? `, ${dayText(one.due_on)}` : ''))
          .join('\n');
      if (!setup) return { name: full_name, cells: ['Not set up yet', '', '', ...PART_COLUMNS.map(nextOf)] };
      const print = setup.lines_per_page === null ? 'Another print' : `${setup.lines_per_page} lines a page`;
      return {
        name: full_name,
        cells: [
          [print, setup.print_name].filter(Boolean).join(', ') + (setup.surah_order === 'backward' ? ', backwards' : ''),
          `Juz ${setup.current_juz}`,
          juzText(records.finished.filter(({ student_id }) => student_id === id).map(({ juz }) => juz)),
          ...PART_COLUMNS.map(nextOf),
        ],
      };
    });
}

const table = (caption: string, heads: readonly string[], rows: readonly Row[]) => `<table>
<caption>${escaped(caption)}</caption>
<thead><tr>${['Student', ...heads].map((head) => `<th scope="col">${head}</th>`).join('')}</tr></thead>
<tbody>
${rows.map(({ name, cells }) => `<tr><th scope="row">${escaped(name)}</th>${cells.map((cell) => `<td>${escaped(cell).replace(/\n/g, '<br>')}</td>`).join('')}</tr>`).join('\n')}
</tbody>
</table>`;

/** A page to print, for one class or for all. Every school day is there, and every other day on which something was recorded. */
export function recordsPage(records: Records, range: Range, madeAt: string): string {
  const classes = [...records.classes].sort((a, b) => a.name.localeCompare(b.name));
  const sections = classes.map(({ id, name }) => {
    const days = daysOf(range)
      .map((day) => ({ day, rows: dayRows(records, id, day) }))
      .filter(({ day, rows }) => rows.length > 0 && (records.school.school_days.includes(weekday(day)) || rows.some(({ cells }) => cells.some(Boolean))));
    return `<section>
<h1>${escaped(name)}</h1>
<p>${escaped(records.school.school_name)}. From the app, ${escaped(madeAt)}. An empty box means that nothing was recorded.</p>
${table('Where each student is', ['Printed Quran', 'Now in', 'Finished', 'Next sabaq', 'Next para', 'Next dhor', 'Next juz test'], studentRows(records, id))}
${days.map(({ day, rows }) => table(`${dayText(day)} ${day.slice(0, 4)}`, ['Attendance', 'Sabaq', 'Sabaq para', 'Dhor', 'Juz test', 'Note to parents'], rows)).join('\n')}
</section>`;
  });
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escaped(records.school.school_name)}: records for the book</title>
<style>${CSS}</style>
</head>
<body>
${sections.join('\n')}
</body>
</html>
`;
}

const CSS = `
@page { size: landscape; margin: 12mm; }
body { margin: 0; color: #000; font: 9pt/1.35 "Readex Pro", system-ui, sans-serif; }
section + section { break-before: page; }
h1 { margin: 0; font-size: 16pt; }
p { margin: 2pt 0 8pt; }
table { width: 100%; margin-bottom: 14pt; border-collapse: collapse; table-layout: fixed; }
caption { padding: 4pt 0; font-size: 11pt; font-weight: 600; text-align: left; break-after: avoid; }
thead { display: table-header-group; }
tr { break-inside: avoid; }
th, td { padding: 3pt 4pt; border: 0.5pt solid #000; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
th { font-weight: 600; }
`;
