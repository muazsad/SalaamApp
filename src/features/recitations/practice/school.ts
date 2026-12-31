// The made-up class for trying the lesson screens before they are connected to the database.
// Nobody here is real. Where each student starts is made up too, and only has to look plausible.

import type { AttendanceStatus } from '@/features/attendance/status';

import type { AbsenceAlert } from '../types';

export type MadeUpStudent = {
  name: string;
  lines_per_page: number | null;
  current_juz: number;
  finished: number[];
  /** Where sabaq started, how many school days ago, and about how many lines a day. */
  sabaq?: { from: [surah: number, ayah: number]; days: number; lines: number };
  para?: { juz: number; pages: [from: number, to: number] };
  dhor?: { juz: number; quarters: number[] }[];
  backward?: boolean;
  /** How the last sabaq ended, for students who need a special case today. */
  lastSabaq?: 'fail' | 'partway';
  test?: { juz: number; inDays: number };
  today?: AttendanceStatus;
  alert?: AbsenceAlert;
};

const upTo = (juz: number) => Array.from({ length: juz }, (_, n) => n + 1);
const HALF = [1, 2];
const FULL = [1, 2, 3, 4];

export const CLASS: MadeUpStudent[] = [
  { name: 'Abdurrahman Siddiqui-Khan', lines_per_page: 15, current_juz: 6, finished: upTo(5), sabaq: { from: [5, 1], days: 14, lines: 8 }, para: { juz: 6, pages: [106, 110] }, dhor: [{ juz: 2, quarters: HALF }] },
  { name: 'Aisha Rahman', lines_per_page: 13, current_juz: 5, finished: upTo(4), sabaq: { from: [4, 24], days: 12, lines: 6 }, para: { juz: 5, pages: [114, 118] }, dhor: [{ juz: 1, quarters: HALF }] },
  { name: 'Bilal Hassan', lines_per_page: 15, current_juz: 30, finished: [], backward: true, sabaq: { from: [114, 1], days: 6, lines: 3 }, para: { juz: 30, pages: [600, 604] } },
  { name: 'Dawud Malik', lines_per_page: null, current_juz: 1, finished: [] }, // new: nothing recorded yet
  { name: 'Fatima Noor', lines_per_page: 15, current_juz: 21, finished: upTo(20), sabaq: { from: [30, 1], days: 14, lines: 12 }, para: { juz: 21, pages: [404, 411] }, dhor: [{ juz: 3, quarters: FULL }, { juz: 12, quarters: FULL }] },
  { name: 'Hafsa Ali', lines_per_page: 16, current_juz: 3, finished: [1, 2, 30], sabaq: { from: [3, 1], days: 8, lines: 7 }, para: { juz: 3, pages: [45, 49] }, dhor: [{ juz: 30, quarters: [1] }], lastSabaq: 'fail' },
  { name: 'Hamza Idris', lines_per_page: 15, current_juz: 3, finished: [1, 2], sabaq: { from: [2, 282], days: 1, lines: 15 }, para: { juz: 3, pages: [42, 47] }, dhor: [{ juz: 1, quarters: HALF }], lastSabaq: 'partway' },
  { name: 'Ibrahim Saleh', lines_per_page: 13, current_juz: 4, finished: [1, 2, 3], sabaq: { from: [3, 93], days: 10, lines: 5 }, para: { juz: 4, pages: [87, 90] }, dhor: [{ juz: 2, quarters: HALF }], today: 'absent', alert: { state: 'told' } },
  { name: 'Khadija Omar', lines_per_page: 15, current_juz: 5, finished: upTo(4), sabaq: { from: [4, 100], days: 9, lines: 7 }, para: { juz: 5, pages: [82, 97] }, dhor: [{ juz: 3, quarters: HALF }], test: { juz: 5, inDays: 5 } },
  { name: 'Layla Mansour', lines_per_page: 15, current_juz: 2, finished: [1, 30], sabaq: { from: [2, 142], days: 9, lines: 6 }, para: { juz: 2, pages: [22, 25] }, dhor: [{ juz: 30, quarters: HALF }], today: 'excused' },
  { name: 'Maryam Aziz', lines_per_page: null, current_juz: 29, finished: [30], sabaq: { from: [67, 1], days: 8, lines: 5 }, para: { juz: 29, pages: [562, 564] }, dhor: [{ juz: 30, quarters: HALF }] },
  { name: 'Musa Farooq', lines_per_page: 16, current_juz: 18, finished: upTo(17), sabaq: { from: [23, 1], days: 11, lines: 10 }, para: { juz: 18, pages: [310, 316] }, dhor: [{ juz: 9, quarters: FULL }] },
  { name: 'Safiya Karim', lines_per_page: 9, current_juz: 30, finished: [], backward: true, sabaq: { from: [108, 1], days: 5, lines: 3 }, para: { juz: 30, pages: [1880, 1886] } },
  { name: 'Yusuf Ahmed', lines_per_page: 15, current_juz: 5, finished: upTo(4), sabaq: { from: [4, 36], days: 7, lines: 6 }, para: { juz: 5, pages: [82, 89] }, dhor: [{ juz: 2, quarters: HALF }] },
  { name: 'Zaynab Saeed', lines_per_page: 14, current_juz: 7, finished: upTo(6), sabaq: { from: [6, 1], days: 9, lines: 9 }, para: { juz: 7, pages: [150, 155] }, dhor: [{ juz: 4, quarters: [1, 2, 3] }], today: 'late' },
];

const FIRST = ['Adam', 'Amina', 'Anas', 'Asma', 'Hana', 'Harun', 'Idris', 'Iman', 'Ismail', 'Sumayya'];
const LAST = ['Bakr', 'Darwish', 'Haddad', 'Mirza', 'Qureshi'];

/** A class of 50, for checking the list and the search box at the size the spec allows for. */
export const LARGE_CLASS: MadeUpStudent[] = LAST.flatMap((last, l) =>
  FIRST.map((first, f) => {
    const like = CLASS[(l * FIRST.length + f) % CLASS.length];
    return { ...like, name: `${first} ${last}`, sabaq: like.sabaq && { ...like.sabaq, days: Math.min(like.sabaq.days, 3) } };
  }),
).sort((a, b) => a.name.localeCompare(b.name));
