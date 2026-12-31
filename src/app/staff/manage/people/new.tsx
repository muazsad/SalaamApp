import { useLocalSearchParams } from 'expo-router';

import { NewPersonScreen, type Role } from '@/features/people/components/NewPersonScreen';

export default function NewPersonRoute() {
  const { role, childId } = useLocalSearchParams<{ role?: Role; childId?: string }>();
  return <NewPersonScreen role={role === 'teacher' ? 'teacher' : 'parent'} childId={childId} />;
}
