import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { useMe, useUserId } from '@/features/auth/hooks';

import * as api from './api';
import { getsMessages } from './rules';
import { asked, clearThisPhone, forgetThisPhone, type MessagesState, syncThisPhone } from './thisPhone';

const MESSAGES = ['messages'] as const;

/** Whether this phone gets messages. Looked at again each time the app is opened, or its settings may have changed. */
export function useMessages() {
  const userId = useUserId().data ?? null;
  const me = useMe().data;
  const gets = me ? getsMessages(me) : false;
  return useQuery<MessagesState>({
    queryKey: [...MESSAGES, userId, gets],
    queryFn: gets ? syncThisPhone : clearThisPhone,
    enabled: Boolean(userId && me),
  });
}

/** An admin may have deleted someone's account, or the answer to their own request got lost. Then the login is still on the phone. */
export function useForgetWhoIsGone(): void {
  const userId = useUserId().data ?? null;
  const isGone = useMe().data === null;
  useEffect(() => {
    if (userId !== null && isGone) forgetThisPhone(userId);
  }, [userId, isGone]);
}

/** Shows the phone's own question, then tells the server. */
export function useTurnOnMessages() {
  const client = useQueryClient();
  const userId = useUserId().data ?? null;
  return useMutation({
    mutationFn: async () => {
      if (userId !== null) asked.save(userId);
      await api.getPhone()?.ask();
    },
    onSettled: () => client.invalidateQueries({ queryKey: MESSAGES }),
  });
}

export function useAddressChanged() {
  const client = useQueryClient();
  return () => void client.invalidateQueries({ queryKey: MESSAGES });
}
