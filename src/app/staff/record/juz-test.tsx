import { useLocalSearchParams } from 'expo-router';

import { JuzTestScreen } from '@/features/recitations/components/JuzTestScreen';

export default function JuzTestRoute() {
  const { classId, day } = useLocalSearchParams<{ classId: string; day: string }>();
  return <JuzTestScreen classId={classId} day={day} />;
}
