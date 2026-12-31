import { useLocalSearchParams } from 'expo-router';

import { StudentScreen } from '@/features/students/components/StudentScreen';

export default function StudentRoute() {
  const { studentId } = useLocalSearchParams<{ studentId: string }>();
  return <StudentScreen key={studentId} studentId={studentId} />;
}
