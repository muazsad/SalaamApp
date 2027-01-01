import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BackButton } from '@/components/BackButton';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Header } from '@/components/Header';
import { Screen } from '@/components/Screen';
import { NameRow } from '@/features/recitations/components/StudentRow';
import { colors } from '@/theme';

import { useRefreshEveryone } from '../hooks';
import { courseText } from '../wording';
import { LoadProblem, type ManageProps, WithEveryone } from './WithEveryone';

const MANAGE = '/staff/manage';

/** Math, English and so on, and how many students take each. */
export function CoursesScreen() {
  return (
    <WithEveryone title="School classes" back={MANAGE}>
      {(props) => <Courses {...props} />}
    </WithEveryone>
  );
}

function Courses({ everyone, today }: ManageProps) {
  const router = useRouter();
  const { refreshing, onRefresh } = useRefreshEveryone();
  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing}>
      <Header title="School classes" before={<BackButton to={MANAGE} />} />
      <LoadProblem />
      <AppText color={colors.quiet}>What the students take at the online school. Teachers enter a grade for each, one student at a time.</AppText>
      <Button label="Add a school class" onPress={() => router.push('/staff/manage/school-classes/new')} />
      {everyone.courses.length === 0 && <EmptyState title="There are no school classes yet." message="Start with one, such as Math." />}
      <View>
        {everyone.courses.map((course) => (
          <NameRow
            key={course.id}
            name={course.name}
            line={courseText(course, everyone, today)}
            onPress={() => router.push({ pathname: '/staff/manage/school-classes/[courseId]', params: { courseId: course.id } })}
          />
        ))}
      </View>
    </Screen>
  );
}
