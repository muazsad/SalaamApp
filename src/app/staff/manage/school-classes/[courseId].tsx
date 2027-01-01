import { useLocalSearchParams } from 'expo-router';

import { CourseScreen } from '@/features/people/components/CourseScreen';

export default function CourseRoute() {
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  return <CourseScreen key={courseId} courseId={courseId} />;
}
