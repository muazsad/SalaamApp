// The only file that loads or saves lessons. For now it uses a made-up class in the phone's memory,
// so that a teacher can try the screens first. To connect the database, give these functions the
// same arguments and answers with Supabase inside. Nothing else has to change.

import { getNetworkStateAsync } from 'expo-network';

import type { Day } from '@/lib/dates';

import { openSchool } from './practice/server';
import type { Part, SaveInput, StaffHome, Student } from './types';
import type { NextPortion } from './wording';

let school: ReturnType<typeof openSchool> | undefined;

/** As slow as a good connection, and it fails in flight mode, just as the real one will. */
async function connect() {
  await new Promise((resolve) => setTimeout(resolve, 150));
  if ((await getNetworkStateAsync()).isConnected === false) throw new Error('No connection.');
  school ??= openSchool({ large: process.env.EXPO_PUBLIC_PRACTICE === 'large' });
  return school;
}

export const getStaffHome = async (): Promise<StaffHome> => (await connect()).staffHome();

/** Everyone in a class in order of name, with what was recorded that day and what is next now. */
export const getClassDay = async (classId: string, day: Day): Promise<Student[]> => (await connect()).classDay(classId, day);

// Everything that saves answers with the student as they are afterwards, on that day.

/** Saving the same student, day, kind and slot again replaces the first save. */
export const saveRecitation = async (input: SaveInput): Promise<Student> => (await connect()).save(input);

export const deleteRecitation = async (studentId: string, day: Day, part: Part, putBack: NextPortion | null): Promise<Student> =>
  (await connect()).remove(studentId, day, part, putBack);

export const bookJuzTest = async (studentId: string, day: Day, test: NextPortion): Promise<Student> =>
  (await connect()).setNext(studentId, day, 1, test);

/** From now on the student has one dhor a day again. */
export const removeSecondDhor = async (studentId: string, day: Day): Promise<Student> =>
  (await connect()).clearNext(studentId, day, { kind: 'dhor', slot: 2 });

/** Adds a finished juz and sets the one to start next, which is null when none is left. */
export const finishJuz = async (studentId: string, day: Day, juz: number, nextJuz: number | null): Promise<Student> =>
  (await connect()).finishJuz(studentId, day, juz, nextJuz);
