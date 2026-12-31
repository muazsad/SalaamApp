import { Stack } from 'expo-router';

import { useRememberView } from '@/features/auth/hooks';

export const unstable_settings = { anchor: '(tabs)' };

/** Every screen in this folder is for staff only. The guard is in AppStack. */
export default function StaffLayout() {
  useRememberView('staff');
  return <Stack screenOptions={{ headerShown: false }} />;
}
