import { EmptyState } from '@/components/EmptyState';
import { Header } from '@/components/Header';
import { Screen } from '@/components/Screen';
import { AccountButton } from '@/features/auth/components/AccountButton';

/** Holds the place of the parent home until the daily record (Phase 4) is built. */
export default function ParentHome() {
  return (
    <Screen>
      <Header title="Daily record" after={<AccountButton />} />
      <EmptyState title="The daily record comes next" message="You are signed in to the parent view." />
    </Screen>
  );
}
