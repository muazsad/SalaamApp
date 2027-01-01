import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { Day } from '@/lib/dates';

import * as api from './api';

const ONE_MINUTE = 60 * 1000;

// Under the child's own key and under "students", so that whatever loads those again loads the reports as well.
// Every minute, so that a decision is on the screen before the message about it comes, two minutes after it.
export const useReports = (childId: string, today: Day) =>
  useQuery({ queryKey: ['child', childId, 'reports', today], queryFn: () => api.getReports(childId, today), refetchInterval: ONE_MINUTE });

/** Only for an admin. A new report shows by itself. */
export const useSchoolReports = (today: Day) =>
  useQuery({ queryKey: ['students', 'reports', today], queryFn: () => api.getSchoolReports(today), refetchInterval: ONE_MINUTE });

/** Attendance starts from a report, and a decision changes it. Also after a failure, which may be a lost answer. */
const loadAgain = (client: QueryClient) =>
  Promise.all([['child'], ['students'], ['student'], ['class-day'], ['roll'], ['parent-home']].map((queryKey) => client.invalidateQueries({ queryKey })));

function useChange<Input extends unknown[]>(change: (...input: Input) => Promise<void>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: Input) => change(...input),
    onSuccess: () => loadAgain(client), // waits, so that the screen shows what is saved
    onError: () => void loadAgain(client),
  });
}

export const useReportAbsence = () => useChange(api.reportAbsence);
export const useTakeBack = () => useChange(api.takeBackAbsence);
export const useDecide = () => useChange(api.decideAbsence);
