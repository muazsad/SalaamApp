import { useLocalSearchParams, useRouter } from 'expo-router';

import { RecordScreen } from '@/features/recitations/components/RecordScreen';
import type { Kind } from '@/features/recitations/wording';

type Params = { studentId: string; classId: string; day: string; kind: Kind; slot: string };

export default function RecordRoute() {
  const router = useRouter();
  const { studentId, classId, day, kind, slot } = useLocalSearchParams<Params>();
  return (
    <RecordScreen
      studentId={studentId}
      classId={classId}
      day={day}
      part={{ kind, slot: Number(slot) }}
      onGo={({ studentId: next, part }) => router.setParams({ studentId: next, kind: part.kind, slot: String(part.slot) })}
    />
  );
}
