// Stands in for the database while the lesson screens are tried out. Everything stays in the phone's
// memory, so closing the app starts the class again. Only ../api.ts may use this file.
//
// Saving does what the database function `save_recitation` does, including what it refuses.

import type { AttendanceStatus } from '@/features/attendance/status';
import { addDays, dayText, schoolToday, weekday, type Day } from '@/lib/dates';

import { ALL_QUARTERS, ayahTiles, chooseEnd, edit, saveInput, startDraft, type FormFor } from '../form';
import type { AbsenceAlert, Part, Recitation, SaveInput, StaffHome, Student } from '../types';
import type { NextPortion, Result } from '../wording';
import { CLASS, LARGE_CLASS, type MadeUpStudent } from './school';

type Row = Recitation & { student_id: string };
type StudentRow = Omit<Student, 'attendance' | 'alert' | 'recitations' | 'next' | 'heard' | 'last_para'> & { class_id: string; alert: AbsenceAlert | null };

const TIME_ZONE = 'America/New_York';
const SCHOOL_DAYS = [1, 2, 3, 4, 6];

export function openSchool({ large = false, now = () => new Date() } = {}) {
  const classes = [{ id: 'class-1', name: 'Practice class' }, ...(large ? [{ id: 'class-2', name: 'Class of 50' }] : [])];
  const students = new Map<string, StudentRow>();
  const attendance = new Map<string, AttendanceStatus>(); // by student and day
  const recitations = new Map<string, Row>(); // by student, day, kind and slot
  const nextPortions = new Map<string, NextPortion & { slot: number }>(); // by student, kind and slot
  let ids = 0;

  const today = () => schoolToday(TIME_ZONE, now());
  const known = (id: string): StudentRow => {
    const student = students.get(id);
    if (!student) throw new Error('No such student.');
    return student;
  };

  function studentOn(row: StudentRow, day: Day): Student {
    const { class_id: _class, alert, ...student } = row;
    const own = [...recitations.values()].filter((one) => one.student_id === row.id && one.day <= day).sort((a, b) => b.day.localeCompare(a.day));
    const last = own.find((one) => one.kind === 'sabaq_para' && one.day < day);
    const times = new Map<number, number>();
    return {
      ...student,
      attendance: attendance.get(`${row.id} ${day}`) ?? null,
      alert: day === today() ? alert : null,
      recitations: own.filter((one) => one.day === day).map(({ student_id: _student, ...one }) => one),
      next: [...nextPortions].filter(([key]) => key.startsWith(`${row.id} `)).map(([, next]) => next),
      heard: own.flatMap(({ id, kind, juz, day: heardOn }) => {
        if ((kind !== 'dhor' && kind !== 'juz_test') || juz == null) return [];
        times.set(juz, (times.get(juz) ?? 0) + 1);
        return times.get(juz)! <= 2 ? [{ recitation_id: id, juz, day: heardOn }] : [];
      }),
      last_para:
        last?.juz != null && last.page_from != null && last.page_to != null
          ? { kind: 'sabaq_para', juz: last.juz, page_from: last.page_from, page_to: last.page_to }
          : null,
    };
  }

  function setNext(studentId: string, slot: number, next: NextPortion) {
    nextPortions.set(`${studentId} ${next.kind} ${slot}`, { ...next, slot });
  }

  function save(input: SaveInput): Student {
    const { p_student_id: student_id, p_day: day, p_kind: kind, p_slot: slot, p_portion: portion, p_next: next } = input;
    const row = known(student_id);
    if (day > today()) throw new Error('A recitation cannot be dated in the future.');
    if (!fitsKind(input)) throw new Error('The portion does not fit this kind of recitation.');

    const key = `${student_id} ${day} ${kind} ${slot}`;
    recitations.set(key, {
      ...portion,
      id: recitations.get(key)?.id ?? `recitation-${++ids}`,
      student_id,
      day,
      kind,
      slot,
      lines: portion.lines ?? null,
      result: input.p_result,
      note: input.p_note,
      mistakes: input.p_mistakes,
    });
    if (!attendance.has(`${student_id} ${day}`)) attendance.set(`${student_id} ${day}`, 'present');
    // The test has been taken. One saved for an earlier day leaves an upcoming booking alone.
    const booked = nextPortions.get(`${student_id} juz_test 1`);
    if (kind === 'juz_test' && (day === today() || (booked?.due_on != null && booked.due_on <= day))) {
      nextPortions.delete(`${student_id} juz_test 1`);
    }
    if (next !== null) setNext(student_id, slot, next);
    return studentOn(row, day);
  }

  const school = {
    today,
    staffHome: (): StaffHome => ({ time_zone: TIME_ZONE, school_days: SCHOOL_DAYS, classes }),
    classDay: (classId: string, day: Day): Student[] =>
      [...students.values()].filter((row) => row.class_id === classId).map((row) => studentOn(row, day)),
    save,
    /** Removes a record. `putBack` becomes what is next, when the record is today's. */
    remove(studentId: string, day: Day, part: Part, putBack: NextPortion | null): Student {
      recitations.delete(`${studentId} ${day} ${part.kind} ${part.slot}`);
      if (putBack !== null) setNext(studentId, part.slot, putBack);
      return studentOn(known(studentId), day);
    },
    setNext(studentId: string, day: Day, slot: number, next: NextPortion): Student {
      setNext(studentId, slot, next);
      return studentOn(known(studentId), day);
    },
    clearNext(studentId: string, day: Day, part: Part): Student {
      nextPortions.delete(`${studentId} ${part.kind} ${part.slot}`);
      return studentOn(known(studentId), day);
    },
    finishJuz(studentId: string, day: Day, juz: number, nextJuz: number | null): Student {
      const row = known(studentId);
      const finished_juz = [...new Set([...row.finished_juz, juz])];
      students.set(studentId, { ...row, finished_juz, current_juz: nextJuz ?? row.current_juz });
      return studentOn(known(studentId), day);
    },
  };

  // The last few weeks, recorded the way a teacher would, with the same rules as the form.
  const enrol = (classId: string) => (made: MadeUpStudent, n: number) => {
    const id = `${classId}-student-${n + 1}`;
    students.set(id, {
      id,
      full_name: made.name,
      class_id: classId,
      lines_per_page: made.lines_per_page,
      current_juz: made.current_juz,
      surah_order: made.backward ? 'backward' : 'forward',
      finished_juz: made.finished,
      alert: made.alert ?? null,
    });
    if (made.sabaq) {
      const [surah, ayah] = made.sabaq.from;
      setNext(id, 1, { kind: 'sabaq', start_surah: surah, start_ayah: ayah });
    }
    if (made.para) {
      const [page_from, page_to] = made.para.pages;
      setNext(id, 1, { kind: 'sabaq_para', juz: made.para.juz, page_from, page_to });
    }
    made.dhor?.forEach((dhor, d) => setNext(id, d + 1, { kind: 'dhor', ...dhor }));

    const days = schoolDaysBefore(today(), Math.max(made.sabaq?.days ?? 0, 5));
    days.forEach((day, d) => {
      const isLast = d === days.length - 1;
      const away = !isLast && (n * 7 + d * 3) % 19 === 0;
      attendance.set(`${id} ${day}`, away ? 'absent' : (n + d) % 13 === 0 ? 'late' : 'present');
      if (away || !made.sabaq || d < days.length - made.sabaq.days) return;
      recordDay(id, made, day, n * 5 + d * 3, isLast);
    });
    attendance.set(`${id} ${today()}`, made.today ?? 'present');
    if (made.test) {
      const due_on = addDays(today(), made.test.inDays);
      setNext(id, 1, { kind: 'juz_test', juz: made.test.juz, quarters: ALL_QUARTERS, due_on });
    }
  };

  function recordDay(id: string, made: MadeUpStudent, day: Day, mix: number, isLast: boolean) {
    const student = studentOn(known(id), day);
    for (const { kind, slot } of student.next) {
      const form: FormFor = { student: studentOn(known(id), day), part: { kind, slot }, day, today: day };
      let draft = startDraft(form);
      const mixed = (mix + slot + kind.length) % 11;
      let result: Result = mixed === 0 ? 'fail' : mixed <= 2 ? 'mistakes' : 'good';
      if (kind === 'sabaq') {
        const print = student.lines_per_page ?? 15;
        const tiles = ayahTiles({ ...student, lines_per_page: print }, { ...draft, end: null }, 15).groups.flat();
        const last = tiles.filter(({ lines }, t) => t === 0 || lines! <= made.sabaq!.lines).at(-1)!;
        if (draft.end === null) draft = chooseEnd(student, draft, { surah: last.surah, ayah: last.ayah });
        draft = { ...draft, lines: draft.lines ?? made.sabaq!.lines, ends_partway: isLast && made.lastSabaq === 'partway' };
        if (isLast) result = made.lastSabaq === 'fail' ? 'fail' : 'good';
      }
      const note = kind === 'sabaq' && result === 'fail' ? 'Please listen to this at home tonight.' : '';
      const input = saveInput(form, edit(draft, { result, note }));
      if (input === null) throw new Error(`The made-up lesson for ${made.name} on ${dayText(day)} is incomplete.`);
      save(input);
    }
  }

  CLASS.forEach(enrol('class-1'));
  if (large) LARGE_CLASS.forEach(enrol('class-2'));
  return school;
}

/** The check `portion_fits_kind` on the table `recitations`. */
function fitsKind({ p_kind: kind, p_portion: p }: SaveInput): boolean {
  switch (kind) {
    case 'sabaq':
      return p.start_surah != null && p.start_ayah != null && p.end_surah != null && p.end_ayah != null && p.lines != null && p.lines >= 1;
    case 'sabaq_para':
      return p.juz != null && p.page_from != null && p.page_to != null && p.page_to >= p.page_from;
    case 'dhor':
    case 'juz_test':
      return p.juz != null && p.quarters != null && p.quarters.length > 0 && p.quarters.every((quarter) => ALL_QUARTERS.includes(quarter));
  }
}

/** The school days before a day, oldest first. */
function schoolDaysBefore(day: Day, count: number): Day[] {
  const days: Day[] = [];
  for (let at = addDays(day, -1); days.length < count; at = addDays(at, -1)) {
    if (SCHOOL_DAYS.includes(weekday(at))) days.unshift(at);
  }
  return days;
}
