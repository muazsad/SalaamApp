import { useLocalSearchParams } from 'expo-router';

import { BreakScreen } from '@/features/people/components/BreakScreen';

export default function BreakRoute() {
  const { breakId } = useLocalSearchParams<{ breakId: string }>();
  return <BreakScreen key={breakId} breakId={breakId} />;
}
