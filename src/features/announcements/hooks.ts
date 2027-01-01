import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import * as api from './api';

const KEY = ['child', 'announcements'] as const; // under "child", so that pulling the daily record down loads them again
const ONE_MINUTE = 60 * 1000;

// Every minute, so that a new one is on the screen before the message about it comes, two minutes after it was posted.
export const useAnnouncements = () => useQuery({ queryKey: KEY, queryFn: api.getAnnouncements, refetchInterval: ONE_MINUTE });

export function useMarkRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.markRead,
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }), // waits, so that it does not show again for a moment
    onError: () => void client.invalidateQueries({ queryKey: KEY }), // it may have arrived
  });
}
