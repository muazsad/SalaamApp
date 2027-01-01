import { Stack } from 'expo-router';

import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Loading } from '@/components/Loading';
import { Screen } from '@/components/Screen';
import { TextLink } from '@/components/TextLink';
import { Messages } from '@/features/messages/components/Messages';

import { HOME_ROUTES } from '../homes';
import { useAccess, useFollowUser, useSignOut } from '../hooks';
import { lastView } from '../lastView';
import { homeView, viewsFor } from '../rules';

/**
 * Every screen of the app, and who may open it. Opening any other screen leads to the sign-in or to
 * the person's own view. This only keeps people on the right screens: what they can read is decided
 * by the rules in the database.
 */
export function AppStack() {
  useFollowUser();
  const access = useAccess();
  const { signOut, isPending } = useSignOut();

  if (access.status === 'no_database') {
    return (
      <Screen>
        <EmptyState title="No database" message="Start the app on the computer with: npm run phone" />
      </Screen>
    );
  }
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
        <TextLink label={isPending ? 'Signing out' : 'Sign out'} disabled={isPending} onPress={signOut} />
      </Screen>
    );
  }

  const signedIn = access.status === 'signed_in';
  const views = signedIn && access.me ? viewsFor(access.me) : [];
  const home = homeView(views, lastView.read());
  const homeRoute = home === null ? 'index' : HOME_ROUTES[home];
  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={signedIn} redirectTo="sign-in">
          <Stack.Protected guard={home === null} redirectTo={homeRoute}>
            <Stack.Screen name="index" />
          </Stack.Protected>
          <Stack.Protected guard={home !== null} redirectTo="index">
            <Stack.Screen name="account" />
          </Stack.Protected>
          <Stack.Protected guard={views.includes('staff')} redirectTo={homeRoute}>
            <Stack.Screen name="staff" />
          </Stack.Protected>
          <Stack.Protected guard={views.includes('parent')} redirectTo={homeRoute}>
            <Stack.Screen name="parent" />
          </Stack.Protected>
        </Stack.Protected>
        <Stack.Protected guard={!signedIn} redirectTo={homeRoute}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
      </Stack>
      {signedIn && access.me && <Messages />}
    </>
  );
}
