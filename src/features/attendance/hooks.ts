import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { Day } from '@/lib/dates';

import * as api from './api';
import type { AttendanceToSave } from './status';

const ONE_MINUTE = 60 * 1000;

/** A parent may report an absence while the list is open. What the teacher has tapped stays as it is. */
export const useRoll = (classId: string, day: Day) =>
  useQuery({ queryKey: ['roll', classId, day], queryFn: () => api.getRoll(classId, day), refetchInterval: ONE_MINUTE });

export function useSaveAttendance(day: Day) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (toSave: AttendanceToSave) => api.saveAttendance(day, toSave),
    onSuccess: () => client.invalidateQueries({ queryKey: ['roll'] }), // waits, so that the list shows what is saved
    onError: () => void client.invalidateQueries({ queryKey: ['roll'] }), // part of it may have been saved
    onSettled: () => {
      for (const queryKey of [['students'], ['student'], ['class-day']]) void client.invalidateQueries({ queryKey });
    },
  });
}
