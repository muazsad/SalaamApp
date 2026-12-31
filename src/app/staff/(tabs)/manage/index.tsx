import { useIsAdmin } from '@/features/auth/hooks';
import { ManageScreen } from '@/features/people/components/ManageScreen';

/** The bar has no route guards of its own, and shows a screen for a moment before it leaves it. */
export default function ManageRoute() {
  return useIsAdmin() ? <ManageScreen /> : null;
}
