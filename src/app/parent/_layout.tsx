import { Stack } from 'expo-router';

import { useRememberView } from '@/features/auth/hooks';

/** Every screen in this folder is for parents only. The guard is in AppStack. */
export default function ParentLayout() {
  useRememberView('parent');
  return <Stack screenOptions={{ headerShown: false }} />;
}
