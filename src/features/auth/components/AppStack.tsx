import { Stack } from 'expo-router';

import { ErrorState } from '@/components/ErrorState';
import { Loading } from '@/components/Loading';
import { Screen } from '@/components/Screen';
import { TextLink } from '@/components/TextLink';

import { useAccess, useFollowUser, useSignOut } from '../hooks';
import { viewsFor } from '../rules';

/**
 * Every screen of the app, and who may open it. A screen that someone may not open sends them to
 * "index", which finds the right one. This only keeps people on the right screens: what they can
 * read is decided by the rules in the database.
 */
export function AppStack() {
  useFollowUser();
  const access = useAccess();
  const signOut = useSignOut();

  if (access.status === 'loading') {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }
  if (access.status === 'failed') {
    return (
      <Screen>
        <ErrorState message="Could not load your account. Check the connection and try again." onRetry={access.retry} />
        <TextLink label="Sign out" onPress={() => signOut.mutate()} />
      </Screen>
    );
  }

  const signedIn = access.status === 'signed_in';
  const views = signedIn && access.me ? viewsFor(access.me) : [];
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={signedIn} redirectTo="sign-in">
        <Stack.Screen name="index" />
        <Stack.Protected guard={views.length > 0} redirectTo="index">
          <Stack.Screen name="account" />
        </Stack.Protected>
        <Stack.Protected guard={views.includes('staff')} redirectTo="index">
          <Stack.Screen name="staff" />
        </Stack.Protected>
        <Stack.Protected guard={views.includes('parent')} redirectTo="index">
          <Stack.Screen name="parent" />
        </Stack.Protected>
      </Stack.Protected>
      <Stack.Protected guard={!signedIn} redirectTo="index">
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
    </Stack>
  );
}
