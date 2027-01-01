import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { Day } from '@/lib/dates';

import * as api from './api';
import type { ClassDay, SaveInput, Student } from './types';
import type { NextPortion } from './wording';

const ONE_MINUTE = 60 * 1000;
const classDayKey = ({ classId, day }: ClassDay) => ['class-day', classId, day];

export const useClassDay = (of: ClassDay) =>
  useQuery({
    queryKey: classDayKey(of),
    queryFn: () => api.getClassDay(of),
    // While someone is absent, it shows by itself when their parents have been told.
    refetchInterval: ({ state }) => (state.data?.some(({ alert }) => alert !== null) ? ONE_MINUTE : false),
  });

export type LessonChange =
  | { do: 'save'; input: SaveInput; saveId: string }
  | { do: 'delete'; studentId: string; recitationId: string; putBack: NextPortion | null }
  | { do: 'book'; studentId: string; test: NextPortion }
  | { do: 'remove-second-dhor'; studentId: string }
  | { do: 'finish-juz'; studentId: string; juz: number; nextJuz: number | null };

function send(change: LessonChange, day: Day): Promise<void> {
  switch (change.do) {
    case 'save':
      return api.saveRecitation(change.input, change.saveId);
    case 'delete':
      return api.deleteRecitation(change.studentId, change.recitationId, change.putBack);
    case 'book':
      return api.bookJuzTest(change.studentId, change.test);
    case 'remove-second-dhor':
      return api.removeSecondDhor(change.studentId);
    case 'finish-juz':
      return api.finishJuz(change.studentId, day, change.juz, change.nextJuz);
  }
}

/** Every change to a lesson. It answers once the student in the class list is as they are now. */
export function useChangeLesson(of: ClassDay) {
  const client = useQueryClient();
  const loadAgain = () => {
    // All of the class, because Save goes on to the next student, whom someone else may have heard meanwhile.
    // What is next, and when each juz was heard, also show on other days. And the same lessons are on the
    // student page, on the attendance list and in the parent view.
    for (const queryKey of [['class-day'], ['students'], ['student'], ['roll'], ['parent-home'], ['child']]) void client.invalidateQueries({ queryKey });
  };
  return useMutation({
    mutationFn: async (change: LessonChange): Promise<Student | null> => {
      await send(change, of.day);
      // From here on it is saved, so a connection that drops now is no reason to say "Not saved".
      const student = change.do === 'save' ? change.input.p_student_id : change.studentId;
      return api.getClassDay(of, student).then(([one]) => one ?? null, () => null);
    },
    onSuccess: async (changed) => {
      await client.cancelQueries({ queryKey: ['class-day'] }); // an older answer must not overwrite this one
      if (changed) {
        client.setQueryData<Student[]>(classDayKey(of), (students) => students?.map((student) => (student.id === changed.id ? changed : student)));
      }
      loadAgain();
    },
    onError: loadAgain, // it may have arrived after all
  });
}
