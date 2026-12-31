import { useLocalSearchParams } from 'expo-router';

import { DailyRecordScreen } from '@/features/children/components/DailyRecordScreen';
import { dayInAddress } from '@/features/messages/rules';

export default function DailyRecordRoute() {
  const params = useLocalSearchParams<{ child?: string; day?: string; message?: string }>();
  return <DailyRecordScreen opened={dayInAddress(params)} message={params.message} />;
}
