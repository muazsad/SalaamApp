import { Stack } from 'expo-router';

import { HOME_ROUTES } from '@/features/auth/homes';
import { useIsAdmin, useRememberView } from '@/features/auth/hooks';

export const unstable_settings = { anchor: '(tabs)' };

/** Every screen in this folder is for staff only. The guard for that is in AppStack. */
export default function StaffLayout() {
  useRememberView('staff');
  const { screen, params } = HOME_ROUTES.staff.params;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={useIsAdmin()} redirectTo={{ name: screen, params }}>
        <Stack.Screen name="manage" />
      </Stack.Protected>
    </Stack>
  );
}
