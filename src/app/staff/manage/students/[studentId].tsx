import { useLocalSearchParams } from 'expo-router';

import { ManageStudentScreen } from '@/features/people/components/ManageStudentScreen';

export default function ManageStudentRoute() {
  const { studentId } = useLocalSearchParams<{ studentId: string }>();
  return <ManageStudentScreen key={studentId} studentId={studentId} />;
}
