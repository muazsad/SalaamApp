import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Section } from '@/components/Section';
import { ErrorState } from '@/components/ErrorState';
import { Icon } from '@/components/Icon';
import { Loading } from '@/components/Loading';
import { useStacked } from '@/components/useStacked';
import { fromList, type List } from '@/features/students/lists';
import type { Day } from '@/lib/dates';
import { colors, spacing, touch } from '@/theme';

import { gradeOf } from '../form';
import { useCourses } from '../hooks';
import type { Course } from '../types';
import { gradeDay, numbersNow } from '../wording';

type Props = { studentId: string; today: Day; list: List };

/** On the student page: the student's school classes, each with its last grade. A tap opens the grade form. */
export function SchoolGrades({ studentId, today, list }: Props) {
  const router = useRouter();
  const courses = useCourses(studentId);
  return (
    <Section title="School grades">
      {courses.isError && courses.data === undefined && (
        <ErrorState message="Could not load the grades. Check the connection and try again." onRetry={() => void courses.refetch()} />
      )}
      {courses.isPending && <Loading />}
      {courses.data?.length === 0 && <AppText color={colors.quiet}>No school classes. An admin can add them under Manage.</AppText>}
      {courses.data && courses.data.length > 0 && (
        <View>
          {courses.data.map((course) => (
            <CourseRow
              key={course.id}
              course={course}
              today={today}
              onPress={() => router.push({ pathname: '/staff/grades/[studentId]', params: { studentId, courseId: course.id, ...fromList(list) } })}
            />
          ))}
        </View>
      )}
    </Section>
  );
}

type RowProps = { course: Course; today: Day; onPress: () => void };

function CourseRow({ course, today, onPress }: RowProps) {
  const { grade } = numbersNow(course);
  const day = gradeDay(course, today);
  const done = gradeOf(course, today) !== null;
  const stacked = useStacked();
  const now = (done || grade !== null) && (
    <View style={styles.now}>
      {done && <Icon name="tick" color={colors.thread} />}
      {grade !== null && (
        <AppText variant="portion" color={colors.thread}>
          {grade}
        </AppText>
      )}
    </View>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[course.name, grade === null ? 'no grade yet' : `last grade ${grade}, ${day}`, done && 'recorded today'].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.name}>
        <AppText variant="name">{course.name}</AppText>
        <AppText variant="label" color={colors.quiet}>
          {day ?? 'No grade yet'}
        </AppText>
        {stacked && now}
      </View>
      {!stacked && now}
      <Icon name="forward" color={colors.thread} size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: touch.target, flexDirection: 'row', alignItems: 'center', gap: spacing.s, paddingVertical: spacing.s },
  name: { flex: 1 },
  now: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  pressed: { opacity: 0.7 },
});
