import { useLocalSearchParams } from 'expo-router';

import { AnnouncementScreen } from '@/features/people/components/AnnouncementScreen';

export default function AnnouncementRoute() {
  const { announcementId } = useLocalSearchParams<{ announcementId: string }>();
  return <AnnouncementScreen key={announcementId} announcementId={announcementId} />;
}
