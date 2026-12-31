import { useRouter } from 'expo-router';

import { Header } from '@/components/Header';
import { IconButton } from '@/components/IconButton';
import { Screen } from '@/components/Screen';
import { AccountDetails } from '@/features/auth/components/AccountDetails';
import { HOMES } from '@/features/auth/homes';
import { useHomeView } from '@/features/auth/hooks';

export default function Account() {
  const router = useRouter();
  const home = useHomeView();
  // There is nothing to go back to when the app was opened on this screen.
  const back = () => (router.canGoBack() || home === null ? router.back() : router.replace(HOMES[home]));
  return (
    <Screen>
      <Header title="Account" before={<IconButton name="back" label="Back" onPress={back} />} />
      <AccountDetails />
    </Screen>
  );
}
