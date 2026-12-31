import { Stack } from 'expo-router';

/** Every screen in this folder is for admins only. The guard is in the staff layout. */
export default function ManageLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
