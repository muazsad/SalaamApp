import { useRouter } from 'expo-router';

import { TextLink } from '@/components/TextLink';

/** Goes in the header of the first screen of each view. */
export function AccountButton() {
  const router = useRouter();
  return <TextLink small label="Account" onPress={() => router.push('/account')} />;
}
