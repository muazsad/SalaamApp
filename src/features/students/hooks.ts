import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { sundayOf } from '@/features/children/days';
import { paceStarts } from '@/features/recitations/pace';
import type { Day } from '@/lib/dates';

import * as api from './api';
import type { SetupToSave } from './setup';
import type { School } from './types';

const SCHOOL = ['staff-school'] as const;
const studentKey = (studentId: string) => ['student', studentId] as const;

export const useSchool = () => useQuery({ queryKey: SCHOOL, queryFn: api.getSchool });

const ONE_MINUTE = 60 * 1000;

export function useStudents({ classes, time_zone }: Pick<School, 'classes' | 'time_zone'>, today: Day) {
  const classIds = classes.map(({ id }) => id);
  return useQuery({
    queryKey: ['students', today, classIds],
    queryFn: () => api.getStudents(classIds, today, time_zone),
    // While someone is absent, it shows by itself when their parents have been told.
    refetchInterval: ({ state }) => (state.data?.some(({ alert }) => alert !== null) ? ONE_MINUTE : false),
  });
}

export function useDetails(studentId: string, today: Day) {
  const since = paceStarts(today);
  return useQuery({ queryKey: [...studentKey(studentId), 'details', since], queryFn: () => api.getDetails(studentId, since) });
}

export const useStaffWeek = (studentId: string, monday: Day) =>
  useQuery({ queryKey: [...studentKey(studentId), 'week', monday], queryFn: () => api.getWeek(studentId, monday, sundayOf(monday)) });

export function useSaveSetup(studentId: string, today: Day) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (toSave: SetupToSave) => api.saveSetup(studentId, today, toSave),
    // Waits for the new set-up, so that the page does not show the old one first.
    onSuccess: () => client.invalidateQueries({ queryKey: studentKey(studentId) }),
    onError: () => void client.invalidateQueries({ queryKey: studentKey(studentId) }), // part of it may have been saved
    onSettled: () => {
      for (const queryKey of [['students'], ['class-day']]) void client.invalidateQueries({ queryKey });
    },
  });
}

/** Pulling a staff screen down loads everything on it again. */
export function usePullToRefresh() {
  const client = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([SCHOOL, ['students'], ['student'], ['class-day'], ['roll'], ['child']].map((queryKey) => client.refetchQueries({ queryKey, type: 'active' })));
    setRefreshing(false);
  };
  return { refreshing, refresh: () => void refresh() };
}
