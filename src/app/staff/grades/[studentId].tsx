import { useLocalSearchParams } from 'expo-router';

import { GradeScreen } from '@/features/grades/components/GradeScreen';
import { listOf } from '@/features/students/lists';

export default function GradesRoute() {
  const { studentId, courseId, from } = useLocalSearchParams<{ studentId: string; courseId: string; from?: string }>();
  return <GradeScreen key={studentId} studentId={studentId} courseId={courseId} list={listOf(from)} />;
}
