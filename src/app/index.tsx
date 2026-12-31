import { Redirect } from 'expo-router';

import { Screen } from '@/components/Screen';
import { NoView } from '@/features/auth/components/NoView';
import { HOMES } from '@/features/auth/homes';
import { useHomeView } from '@/features/auth/hooks';

/** Nobody stays here: it sends each person to their own view. */
export default function Index() {
  const home = useHomeView();
  if (home !== null) return <Redirect href={HOMES[home]} />;
  return (
    <Screen>
      <NoView />
    </Screen>
  );
}
