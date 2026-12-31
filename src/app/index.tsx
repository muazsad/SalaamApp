import { Screen } from '@/components/Screen';
import { NoView } from '@/features/auth/components/NoView';

/** Only for a login with no view. Everyone else is sent to their own view by AppStack. */
export default function Index() {
  return (
    <Screen>
      <NoView />
    </Screen>
  );
}
