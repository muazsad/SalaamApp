import { useLocalSearchParams } from 'expo-router';

import { PersonScreen } from '@/features/people/components/PersonScreen';

export default function PersonRoute() {
  const { personId } = useLocalSearchParams<{ personId: string }>();
  return <PersonScreen key={personId} personId={personId} />;
}
