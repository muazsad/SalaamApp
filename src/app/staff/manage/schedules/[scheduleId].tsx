import { useLocalSearchParams } from 'expo-router';

import { ScheduleScreen } from '@/features/people/components/ScheduleScreen';

export default function ScheduleRoute() {
  const { scheduleId } = useLocalSearchParams<{ scheduleId: string }>();
  return <ScheduleScreen key={scheduleId} scheduleId={scheduleId} />;
}
