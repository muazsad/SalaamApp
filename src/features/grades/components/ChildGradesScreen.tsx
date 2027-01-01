import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Bar } from '@/components/Bar';
import { Section } from '@/components/Section';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Loading } from '@/components/Loading';
import { type ChildViewProps, ParentScreen } from '@/features/children/components/ParentScreen';
import type { Day } from '@/lib/dates';
import { colors, spacing } from '@/theme';

import { useChildCourses } from '../hooks';
import type { Course } from '../types';
import { beforeLast, gradeDay, numbersNow, progressText } from '../wording';
import { GradeHistory } from './GradeHistory';

/** One child's school classes, each with the last grade and the ones before it. Nothing here tells a low grade apart. */
export function ChildGradesScreen() {
  return <ParentScreen title="Grades" view={ChildGrades} />;
}

function ChildGrades({ child, today }: ChildViewProps) {
  const courses = useChildCourses(child.id);
  return (
    <>
      {courses.isError && (
        <ErrorState message="Could not load the grades. Check the connection and try again." onRetry={() => void courses.refetch()} />
      )}
      {courses.isPending && <Loading />}
      {courses.data?.length === 0 && <EmptyState title="No school classes yet." message="They show here when the school has added them." />}
      {courses.data?.map((course) => <CourseCard key={course.id} course={course} today={today} />)}
    </>
  );
}

function CourseCard({ course, today }: { course: Course; today: Day }) {
  const now = numbersNow(course);
  const progress = progressText(now);
  const day = gradeDay(course, today);
  const said = [now.grade === null ? 'no grade yet' : `last grade ${now.grade}, ${day}`, progress].filter(Boolean).join('. ');
  return (
    <Section title={course.name}>
      <View accessible accessibilityLabel={`${course.name}, ${said}`}>
        <View style={styles.row}>
          <View style={styles.words}>
            <AppText weight="medium">{now.grade === null ? 'No grade yet' : 'Last grade'}</AppText>
            {day !== null && (
              <AppText variant="label" color={colors.quiet}>
                {day}
              </AppText>
            )}
          </View>
          {now.grade !== null && (
            <AppText variant="title" color={colors.thread}>
              {now.grade}
            </AppText>
          )}
        </View>
        {now.grade !== null && <Bar part={now.grade / 100} />}
        {progress !== null && (
          <AppText variant="label" color={colors.quiet}>
            {progress}
          </AppText>
        )}
      </View>
      <GradeHistory grades={beforeLast(course)} today={today} atFirst={3} />
    </Section>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: spacing.s },
  words: { flexShrink: 1 },
});
