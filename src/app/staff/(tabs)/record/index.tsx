import { useLocalSearchParams } from 'expo-router';

import { ClassScreen } from '@/features/recitations/components/ClassScreen';

/** The summary opens it on a class. Each time counts as a new one, also for the same class. */
export default function RecordRoute() {
  const { classId, opened } = useLocalSearchParams<{ classId?: string; opened?: string }>();
  return <ClassScreen key={opened} opensOn={classId} />;
}
