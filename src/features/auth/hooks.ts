import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect } from 'react';

import { forgetThisPhone, removeThisPhone, whileLeaving } from '@/features/messages/thisPhone';

import * as api from './api';
import { lastView } from './lastView';
import { homeView, type Me, SessionEnded, type View, viewsFor } from './rules';

const USER = ['user'] as const;
const ONE_MINUTE = 60 * 1000;

/** Keeps the app in step with who is signed in. Used once, by the root layout. */
export function useFollowUser(): void {
  const client = useQueryClient();
  useEffect(
    () =>
      api.onUserChange((userId) => {
        if (userId === client.getQueryData(USER)) return;
        client.setQueryData(USER, userId);
        // Nothing that one person loaded may be left for the next.
        client.removeQueries({ predicate: (query) => query.queryKey[0] !== USER[0] });
        if (userId === null) lastView.forget();
      }),
    [client],
  );
}

export function useUserId() {
  // useFollowUser keeps this up to date, so it is only asked for once.
  return useQuery({ queryKey: USER, queryFn: api.getUserId, staleTime: Infinity, gcTime: Infinity });
}

/** When the server has ended the session, nothing stays on the phone, and the sign-in opens. */
async function getMe(userId: string): Promise<Me | null> {
  try {
    return await api.getMe(userId);
  } catch (error) {
    if (error instanceof SessionEnded) {
      // Not whileLeaving: it lasts until the server has answered, and someone else can sign in before that. Nothing
      // has to be held back here either, because the server takes no phone from a session that has ended.
      forgetThisPhone(userId);
      await api.signOut();
    }
    throw error;
  }
}

/** The signed-in person. It is checked again every minute, so a teacher made inactive is let out. */
export function useMe() {
  const userId = useUserId().data ?? null;
  return useQuery({
    queryKey: ['me', userId],
    queryFn: () => (userId === null ? null : getMe(userId)),
    enabled: userId !== null,
    refetchInterval: ONE_MINUTE,
  });
}

export type Access =
  | { status: 'no_database' }
  | { status: 'loading' }
  | { status: 'failed'; retry: () => void }
  | { status: 'signed_out' }
  | { status: 'signed_in'; me: Me | null };

/** What the root layout needs to know before it can open any screen. */
export function useAccess(): Access {
  const user = useUserId();
  const me = useMe();
  if (!api.isConnectedToDatabase()) return { status: 'no_database' };
  if (user.data === undefined) {
    return user.isError && !user.isFetching
      ? { status: 'failed', retry: () => void user.refetch() }
      : { status: 'loading' };
  }
  if (user.data === null) return { status: 'signed_out' };
  if (me.data === undefined) {
    return me.isError && !me.isFetching
      ? { status: 'failed', retry: () => void me.refetch() }
      : { status: 'loading' };
  }
  return { status: 'signed_in', me: me.data };
}

/** The view the app opens in, or null for a login that has none. */
export function useHomeView() {
  const me = useMe().data;
  return me ? homeView(viewsFor(me), lastView.read()) : null;
}

/** Whether to show Manage. What an admin may really do is decided by the server. */
export const useIsAdmin = () => useMe().data?.isAdmin ?? false;

/** Remembers the view someone is in, so that the app opens there next time. */
export function useRememberView(view: View): void {
  useFocusEffect(useCallback(() => void lastView.save(view), [view]));
}

export const useSendCode = () => useMutation({ mutationFn: api.sendCode });
export const useSignInWithCode = () => useMutation({ mutationFn: api.signInWithCode });
export const useSignInWithPassword = () => useMutation({ mutationFn: api.signInWithPassword });
/** Messages stop on this phone first: that can only be done while the person is still signed in. */
export const useSignOut = () =>
  useMutation({
    mutationFn: () =>
      whileLeaving(async () => {
        await removeThisPhone();
        await api.signOut();
      }),
  });

/** Deletes the account, then signs out. Nothing about messages to this person stays on the phone. */
export function useDeleteMyAccount() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.deleteMyAccount,
    onSuccess: () => {
      const userId = client.getQueryData<string | null>(USER);
      if (userId) forgetThisPhone(userId);
      return whileLeaving(api.signOut);
    },
  });
}
