import { useLocalSearchParams } from 'expo-router';

import { AttendanceScreen } from '@/features/attendance/components/AttendanceScreen';
import { listOf } from '@/features/students/lists';

export default function AttendanceRoute() {
  const { classId, day, from } = useLocalSearchParams<{ classId: string; day?: string; from?: string }>();
  return <AttendanceScreen classId={classId} day={day ?? null} list={listOf(from)} />;
}
