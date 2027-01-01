import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { useForgetWhoIsGone } from '@/features/messages/hooks';

import { useSignOut } from '../hooks';
import { DeleteAccount } from './DeleteAccount';

/** For a login with no view: a teacher who is no longer active, a parent with no child here, or someone who was removed. */
export function NoView() {
  const { signOut, isPending } = useSignOut();
  useForgetWhoIsGone();
  return (
    <>
      <EmptyState
        title="There is nothing here for you yet"
        message="Your login works, but it is not linked to a class or a child. Please ask the school."
      />
      <Button kind="plain" label={isPending ? 'Signing out' : 'Sign out'} disabled={isPending} onPress={signOut} />
      <DeleteAccount />
    </>
  );
}
