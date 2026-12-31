import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import type { Day } from '@/lib/dates';

import * as api from './api';
import { sundayOf } from './days';
import { firstWeek } from './progress';

const HOME = ['parent-home'] as const;
const childKey = (childId: string) => ['child', childId] as const;

export const useParentHome = () => useQuery({ queryKey: HOME, queryFn: api.getParentHome });

export const useWeek = (childId: string, monday: Day) =>
  useQuery({
    queryKey: [...childKey(childId), 'week', monday],
    queryFn: () => api.getWeek(childId, monday, sundayOf(monday)),
  });

export const useNext = (childId: string, enabled: boolean) =>
  useQuery({ queryKey: [...childKey(childId), 'next'], queryFn: () => api.getNext(childId), enabled });

export function useProgress(childId: string, today: Day) {
  const since = firstWeek(today);
  return useQuery({
    queryKey: [...childKey(childId), 'progress', since],
    queryFn: () => api.getProgress(childId, since),
  });
}

export const useLastHeard = (childId: string, juz: number) =>
  useQuery({ queryKey: [...childKey(childId), 'last-heard', juz], queryFn: () => api.getLastHeard(childId, juz) });

/** Pulling the screen down loads everything on it again. */
export function usePullToRefresh() {
  const client = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([HOME, ['child']].map((queryKey) => client.refetchQueries({ queryKey, type: 'active' })));
    setRefreshing(false);
  };
  return { refreshing, refresh: () => void refresh() };
}
