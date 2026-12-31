import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';

import { useSignOut } from '../hooks';
import { DeleteAccount } from './DeleteAccount';

/** For a login with no view: a teacher who is no longer active, or a parent with no child here. */
export function NoView() {
  const signOut = useSignOut();
  return (
    <>
      <EmptyState
        title="There is nothing here for you yet"
        message="Your login works, but it is not linked to a class or a child. Please ask the school."
      />
      <Button kind="plain" label="Sign out" onPress={() => signOut.mutate()} />
      <DeleteAccount />
    </>
  );
}
