import { useRouter } from 'expo-router';

import { Header } from '@/components/Header';
import { IconButton } from '@/components/IconButton';
import { Screen } from '@/components/Screen';
import { AccountDetails } from '@/features/auth/components/AccountDetails';

export default function Account() {
  const router = useRouter();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <Screen>
      <Header title="Account" before={<IconButton name="back" label="Back" onPress={back} />} />
      <AccountDetails />
    </Screen>
  );
}
