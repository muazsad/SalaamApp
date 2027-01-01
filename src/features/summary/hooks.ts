import { useQuery } from '@tanstack/react-query';

import type { Day } from '@/lib/dates';

import * as api from './api';

const ONE_MINUTE = 60 * 1000;

/**
 * Only for an admin: nobody else may ask. It follows by itself what the teachers save. Under "students", so that
 * whatever loads the list of students again loads this as well.
 */
export const useTodaysSummary = (today: Day) =>
  useQuery({ queryKey: ['students', 'summary', today], queryFn: () => api.getToday(today), refetchInterval: ONE_MINUTE });
