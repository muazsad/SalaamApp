import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BackButton } from '@/components/BackButton';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Header } from '@/components/Header';
import { Screen } from '@/components/Screen';
import { fullDate } from '@/features/children/days';
import { NameRow } from '@/features/recitations/components/StudentRow';
import { colors } from '@/theme';

import { useRefreshEveryone } from '../hooks';
import { audienceText, beginning } from '../wording';
import { LoadProblem, type ManageProps, WithEveryone } from './WithEveryone';

const MANAGE = '/staff/manage';

/** What the school told parents. */
export function AnnouncementsScreen() {
  return (
    <WithEveryone title="Announcements" back={MANAGE}>
      {(props) => <Announcements {...props} />}
    </WithEveryone>
  );
}

function Announcements({ everyone: { announcements, classes }, today }: ManageProps) {
  const router = useRouter();
  const { refreshing, onRefresh } = useRefreshEveryone();
  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing}>
      <Header title="Announcements" before={<BackButton to={MANAGE} />} />
      <LoadProblem />
      <AppText color={colors.quiet}>Parents see a new one on top of the daily record when they open the app. Those with messages on are told that there is one.</AppText>
      <Button label="Write an announcement" onPress={() => router.push('/staff/manage/announcements/new')} />
      {announcements.length === 0 && <EmptyState title="There are no announcements yet." />}
      <View>
        {announcements.map((one) => (
          <NameRow
            key={one.id}
            name={`${audienceText(one, classes)}, ${fullDate(one.posted_on, today)}`}
            line={beginning(one.text)}
            onPress={() => router.push({ pathname: '/staff/manage/announcements/[announcementId]', params: { announcementId: one.id } })}
          />
        ))}
      </View>
    </Screen>
  );
}
