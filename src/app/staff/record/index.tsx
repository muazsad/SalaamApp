import { EmptyState } from '@/components/EmptyState';
import { Header } from '@/components/Header';
import { Screen } from '@/components/Screen';
import { AccountButton } from '@/features/auth/components/AccountButton';

/** Holds the place of the staff home until the lesson screens (Phase 2) are merged. */
export default function StaffHome() {
  return (
    <Screen>
      <Header title="Today's class" after={<AccountButton />} />
      <EmptyState title="The class list comes next" message="You are signed in to the staff view." />
    </Screen>
  );
}
