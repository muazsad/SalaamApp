import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Icon } from '@/components/Icon';
import { Loading } from '@/components/Loading';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { useSchool } from '@/features/students/hooks';
import type { School } from '@/features/students/types';
import type { Day } from '@/lib/dates';
import { useToday } from '@/lib/useToday';
import { colors, spacing, touch } from '@/theme';

import { useClassDay } from '../hooks';
import { classList, matches, SEARCH_FROM } from '../lesson';
import { testText } from '../form';
import { NameRow } from './StudentRow';

const LOAD_FAILED = 'Could not load the class. Check the connection and try again.';

type Props = { classId: string; day: Day };

/** Picks the student for a juz test, and shows who has one booked. */
export function JuzTestScreen(props: Props) {
  const school = useSchool();
  if (school.data?.classes.some(({ id }) => id === props.classId)) return <Students {...props} school={school.data} />;
  return (
    <Screen>
      <Top />
      {school.data ? (
        <EmptyState title="This is not one of your classes." />
      ) : school.isError ? (
        <ErrorState message={LOAD_FAILED} onRetry={() => void school.refetch()} />
      ) : (
        <Loading />
      )}
    </Screen>
  );
}

function Top() {
  const router = useRouter();
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back to the class"
        onPress={() => (router.canDismiss() ? router.dismissTo('/staff/record') : router.replace('/staff/record'))}
        style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
        <Icon name="back" color={colors.pen} />
        <AppText variant="control" weight="semibold" color={colors.pen} style={styles.backText}>
          Class
        </AppText>
      </Pressable>
      <AppText variant="title" weight="semibold" accessibilityRole="header">
        Juz test
      </AppText>
      <AppText color={colors.quiet}>Who is taking a test?</AppText>
    </View>
  );
}

function Students({ classId, day, school }: Props & { school: School }) {
  const router = useRouter();
  const today = useToday(school.time_zone);
  const students = useClassDay({ classId, day, today, timeZone: school.time_zone });
  const [search, setSearch] = useState('');
  const all = students.data;
  const { toDo, finished } = classList(all ?? []);
  const here = (all ?? []).filter((student) => (toDo.includes(student) || finished.includes(student)) && matches(student.full_name, search));

  return (
    <Screen onRefresh={() => void students.refetch()}>
      <Top />
      {all && all.length >= SEARCH_FROM && (
        <TextField accessibilityLabel="Search for a student" placeholder="Search" value={search} onChangeText={setSearch} autoCorrect={false} />
      )}
      {students.isError && <ErrorState message={LOAD_FAILED} onRetry={() => void students.refetch()} />}
      {students.isPending && <Loading />}
      {all && here.length === 0 && <EmptyState title="Nobody to show." />}
      <View style={styles.list}>
        {here.map((student) => (
          <NameRow
            key={student.id}
            name={student.full_name}
            line={testText(student)}
            onPress={() =>
              router.push({ pathname: '/staff/record/[studentId]', params: { studentId: student.id, classId, day, kind: 'juz_test', slot: 1 } })
            }
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: touch.target },
  backText: { flexShrink: 1 },
  list: { gap: spacing.s },
  pressed: { opacity: 0.7 },
});
