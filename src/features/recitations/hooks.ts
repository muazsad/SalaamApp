import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { schoolToday, type Day } from '@/lib/dates';

import * as api from './api';
import type { Part, SaveInput, Student } from './types';
import type { NextPortion } from './wording';

export const useStaffHome = () => useQuery({ queryKey: ['staff-home'], queryFn: api.getStaffHome });

const classDayKey = (classId: string, day: Day) => ['class-day', classId, day];

export const useClassDay = (classId: string, day: Day) =>
  useQuery({ queryKey: classDayKey(classId, day), queryFn: () => api.getClassDay(classId, day) });

export type LessonChange =
  | { do: 'save'; input: SaveInput }
  | { do: 'delete'; studentId: string; part: Part; putBack: NextPortion | null }
  | { do: 'book'; studentId: string; test: NextPortion }
  | { do: 'remove-second-dhor'; studentId: string }
  | { do: 'finish-juz'; studentId: string; juz: number; nextJuz: number | null };

function send(change: LessonChange, day: Day): Promise<Student> {
  switch (change.do) {
    case 'save':
      return api.saveRecitation(change.input);
    case 'delete':
      return api.deleteRecitation(change.studentId, day, change.part, change.putBack);
    case 'book':
      return api.bookJuzTest(change.studentId, day, change.test);
    case 'remove-second-dhor':
      return api.removeSecondDhor(change.studentId, day);
    case 'finish-juz':
      return api.finishJuz(change.studentId, day, change.juz, change.nextJuz);
  }
}

/** Every change to a lesson. The answer goes straight into the class list, so nothing waits for it. */
export function useChangeLesson(classId: string, day: Day) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (change: LessonChange) => send(change, day),
    onSuccess: async (changed) => {
      await client.cancelQueries({ queryKey: ['class-day'] }); // an older answer must not overwrite this one
      client.setQueryData<Student[]>(classDayKey(classId, day), (students) =>
        students?.map((student) => (student.id === changed.id ? changed : student)),
      );
      // What is next, and when each juz was heard, also show on other days.
      void client.invalidateQueries({ queryKey: ['class-day'], refetchType: 'none' });
    },
  });
}

/** Today at the school, also when the app stays open past midnight. */
export function useToday(timeZone: string): Day {
  const [today, setToday] = useState(() => schoolToday(timeZone));
  useEffect(() => {
    const check = () => setToday(schoolToday(timeZone));
    const timer = setInterval(check, 60_000);
    const listener = AppState.addEventListener('change', check);
    return () => {
      clearInterval(timer);
      listener.remove();
    };
  }, [timeZone]);
  return today;
}
