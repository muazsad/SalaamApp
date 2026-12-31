import { useRouter } from 'expo-router';

import { IconButton } from '@/components/IconButton';

/** Goes in the header of the first screen of each view. */
export function AccountButton() {
  const router = useRouter();
  return <IconButton name="account" label="Account" onPress={() => router.push('/account')} />;
}
