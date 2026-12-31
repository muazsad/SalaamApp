import { useLocalSearchParams } from 'expo-router';

import { AttendanceScreen } from '@/features/attendance/components/AttendanceScreen';

export default function AttendanceRoute() {
  const { classId } = useLocalSearchParams<{ classId: string }>();
  return <AttendanceScreen classId={classId} />;
}
