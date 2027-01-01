import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import * as api from './api';

const KEY = ['child', 'announcements'] as const; // under "child", so that pulling the daily record down loads them again

export const useAnnouncements = () => useQuery({ queryKey: KEY, queryFn: api.getAnnouncements });

export function useMarkRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.markRead,
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }), // waits, so that it does not show again for a moment
    onError: () => void client.invalidateQueries({ queryKey: KEY }), // it may have arrived
  });
}
