import { useLocalSearchParams } from 'expo-router';

import { StudentScreen } from '@/features/students/components/StudentScreen';
import { listOf } from '@/features/students/lists';

export default function StudentRoute() {
  const { studentId, from } = useLocalSearchParams<{ studentId: string; from?: string }>();
  return <StudentScreen key={studentId} studentId={studentId} list={listOf(from)} />;
}
