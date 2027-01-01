import { type QueryClient, useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect } from 'react';

import { forgetThisPhone, hasLeft, removeThisPhone, whileLeaving } from '@/features/messages/thisPhone';

import * as api from './api';
import { lastView } from './lastView';
import { homeView, type Me, SessionEnded, type View, viewsFor } from './rules';

const USER = ['user'] as const;
const SIGN_OUT = ['sign-out'] as const;
const ONE_MINUTE = 60 * 1000;

/** Whoever is signed in now. What takes a while uses it to see that the next person is not there yet. */
const userNow = (client: QueryClient) => client.getQueryData<string | null>(USER);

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
        hasLeft();
      }),
    [client],
  );
}

export function useUserId() {
  // useFollowUser keeps this up to date, so it is only asked for once.
  return useQuery({ queryKey: USER, queryFn: api.getUserId, staleTime: Infinity, gcTime: Infinity });
}

/** When the server has ended the session, nothing stays on the phone, and the sign-in opens. */
async function getMe(client: QueryClient, userId: string): Promise<Me | null> {
  try {
    return await api.getMe(userId);
  } catch (error) {
    if (error instanceof SessionEnded && userNow(client) === userId) {
      // Without whileLeaving: nothing has to be held back, because the server takes no phone from a session that has ended.
      forgetThisPhone(userId);
      await api.signOut();
    }
    throw error;
  }
}

/** The signed-in person. It is checked again every minute, so a teacher made inactive is let out. */
export function useMe() {
  const client = useQueryClient();
  const userId = useUserId().data ?? null;
  return useQuery({
    queryKey: ['me', userId],
    queryFn: () => (userId === null ? null : getMe(client, userId)),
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
export function useSignOut() {
  const client = useQueryClient();
  const { mutate } = useMutation({
    mutationKey: SIGN_OUT,
    mutationFn: async () => {
      const userId = userNow(client);
      await whileLeaving(async () => {
        await removeThisPhone();
        if (userNow(client) === userId) await api.signOut();
      });
    },
  });
  const isPending = useIsMutating({ mutationKey: SIGN_OUT }) > 0; // the button can be on more than one screen
  // Two quick presses can both come before the button turns off. The second must not sign out the next person.
  const signOut = () => {
    if (client.isMutating({ mutationKey: SIGN_OUT }) === 0) mutate();
  };
  return { signOut, isPending };
}

/** Deletes the account, then signs out. Nothing about messages to this person stays on the phone. */
export function useDeleteMyAccount() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.deleteMyAccount,
    onMutate: () => userNow(client),
    onSuccess: async (_data, _input, userId) => {
      if (!userId || userNow(client) !== userId) return; // they signed out meanwhile
      forgetThisPhone(userId);
      await whileLeaving(api.signOut);
    },
  });
}
