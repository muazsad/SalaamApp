import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BackButton } from '@/components/BackButton';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Header } from '@/components/Header';
import { Screen } from '@/components/Screen';
import { NameRow } from '@/features/recitations/components/StudentRow';
import { clockText } from '@/lib/times';
import { colors } from '@/theme';

import { hasLeft } from '../form';
import { useRefreshEveryone } from '../hooks';
import { count, scheduleText } from '../wording';
import { LoadProblem, type ManageProps, WithEveryone } from './WithEveryone';

const MANAGE = '/staff/manage';

/** For students who come on fewer days than the others, or start later. */
export function SchedulesScreen() {
  return (
    <WithEveryone title="Schedules" back={MANAGE}>
      {(props) => <Schedules {...props} />}
    </WithEveryone>
  );
}

function Schedules({ everyone: { schedules, settings, students }, today }: ManageProps) {
  const router = useRouter();
  const { refreshing, onRefresh } = useRefreshEveryone();
  const on = (id: string) => students.filter((student) => student.schedule_id === id && !hasLeft(student, today)).length;
  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing}>
      <Header title="Schedules" before={<BackButton to={MANAGE} />} />
      <LoadProblem />
      <AppText color={colors.quiet}>
        {`For students who come on fewer days, or start later. Everyone else comes on every school day, from ${clockText(settings.starts_at)}.`}
      </AppText>
      <Button label="Add a schedule" onPress={() => router.push('/staff/manage/schedules/new')} />
      {schedules.length === 0 && <EmptyState title="There are no schedules yet." message="Add one when some students come at other times, such as Quran only." />}
      <View>
        {schedules.map((schedule) => (
          <NameRow
            key={schedule.id}
            name={schedule.name}
            line={`${scheduleText(schedule, settings.school_days)}. ${count(on(schedule.id), 'student')}`}
            onPress={() => router.push({ pathname: '/staff/manage/schedules/[scheduleId]', params: { scheduleId: schedule.id } })}
          />
        ))}
      </View>
    </Screen>
  );
}
