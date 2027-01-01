import { useIsAdmin } from '@/features/auth/hooks';
import { SummaryScreen } from '@/features/summary/components/SummaryScreen';

/** The bar has no route guards of its own, and shows a screen for a moment before it leaves it. */
export default function SummaryRoute() {
  return useIsAdmin() ? <SummaryScreen /> : null;
}
