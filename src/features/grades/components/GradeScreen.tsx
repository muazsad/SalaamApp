import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BackButton, useGoBack } from '@/components/BackButton';
import { Section } from '@/components/Section';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Header } from '@/components/Header';
import { useLeaveGuard } from '@/components/LeaveGuard';
import { Loading } from '@/components/Loading';
import { Screen } from '@/components/Screen';
import { TickTabs } from '@/components/TickTabs';
import { type SchoolProps, WithSchool } from '@/features/students/components/WithSchool';
import { useStudents } from '@/features/students/hooks';
import { fromList, type List } from '@/features/students/lists';
import type { ListedStudent } from '@/features/students/types';
import { colors } from '@/theme';

import { gradeOf, nextCourse } from '../form';
import { useChangeGrade, useCourses } from '../hooks';
import { notDone } from '../problems';
import { numbersNow } from '../wording';
import { GradeForm } from './GradeForm';
import { GradeHistory } from './GradeHistory';

type Props = {
  studentId: string;
  courseId: string;
  /** The list that the student page was opened from. */
  list: List;
};

const studentPage = ({ studentId, list }: Props) => ({ pathname: '/staff/students/[studentId]' as const, params: { studentId, ...fromList(list) } });

/** One student's school classes, one after the other. Only for a student in the list of this teacher or admin. */
export function GradeScreen(props: Props) {
  const back = <BackButton to={studentPage(props)} />;
  return (
    <WithSchool title="School grades" before={back}>
      {(school) => <FindStudent {...props} {...school} />}
    </WithSchool>
  );
}

function FindStudent(props: Props & SchoolProps) {
  // This is only about whose student it is. The list of a new day would load at midnight, and the form would go.
  const [listDay] = useState(props.today);
  const students = useStudents(props.school, listDay);
  const courses = useCourses(props.studentId);
  const student = students.data?.find(({ id }) => id === props.studentId);
  if (student && courses.data) return <Grades {...props} student={student} />;
  const failed = students.isError ? students : courses.isError ? courses : null;
  return (
    <Screen>
      <Header title={student?.full_name ?? 'School grades'} before={<BackButton to={studentPage(props)} />} />
      {failed ? (
        <ErrorState message="Could not load the grades. Check the connection and try again." onRetry={() => void failed.refetch()} />
      ) : students.data && !student ? (
        <EmptyState title="This student is not in your class." />
      ) : (
        <Loading />
      )}
    </Screen>
  );
}

function Grades({ student, today, ...props }: Props & SchoolProps & { student: ListedStudent }) {
  const router = useRouter();
  const { studentId, courseId } = props;
  const goBack = useGoBack(studentPage(props));
  const { data: courses = [] } = useCourses(studentId);
  const change = useChangeGrade(studentId);
  const [edited, setEdited] = useState(false);
  const [done, setDone] = useState<string | null>(null); // what was just saved or deleted
  const [visit, setVisit] = useState(0); // a new number gives a fresh form for the same school class
  const guard = useLeaveGuard({
    edited,
    saving: change.isPending,
    message: `What you entered for ${student.full_name} will be lost.`,
    onLeave: () => setEdited(false),
  });
  const course = courses.find(({ id }) => id === courseId);

  const open = (id: string) => {
    setEdited(false);
    change.reset(); // "Not saved" was about the form being left
    setVisit(visit + 1);
    router.setParams({ courseId: id });
  };

  return (
    <Screen>
      <View>
        <Header title={student.full_name} before={<BackButton to={studentPage(props)} />} />
        {/* Always one line, so that the boxes stay where they are when something is saved. */}
        <AppText variant="label" color={colors.quiet} accessibilityLiveRegion="polite">
          {done ?? 'School grades'}
        </AppText>
      </View>
      {courses.length > 0 && (
        <TickTabs
          tabs={courses.map((one) => ({
            key: one.id,
            name: one.name,
            done: gradeOf(one, today) !== null,
            selected: one.id === courseId,
            onPress: () => guard.askFirst(() => open(one.id)),
          }))}
        />
      )}
      {!course && <EmptyState title={`${student.full_name} does not take this school class.`} message="An admin can change that under Manage." />}
      {course && (
        <GradeForm
          key={`${courseId} ${visit}`}
          studentId={studentId}
          course={course}
          today={today}
          onEdited={setEdited}
          sending={change.isPending}
          failed={change.isError ? change.variables.do : null}
          problem={change.error && notDone(change.error, change.variables.do === 'delete' ? 'deleted' : 'saved')}
          send={async (one) => {
            let now: typeof courses | null;
            try {
              now = await change.mutateAsync(one);
            } catch {
              return false; // the form says so, from `failed`
            }
            setEdited(false);
            const next = one.do === 'save' ? nextCourse(now ?? courses, courseId, today) : course;
            const grade = now?.find(({ id }) => id === courseId);
            setDone(one.do === 'delete' ? `Deleted: ${course.name}, today` : `Saved: ${course.name}${grade && numbersNow(grade).grade !== null ? ` ${numbersNow(grade).grade}` : ''}`);
            if (next) {
              open(next.id);
            } else {
              guard.stop();
              goBack();
            }
            return true;
          }}
        />
      )}
      {course && <Earlier grades={course.grades.filter(({ day }) => day < today)} today={today} />}
      {guard.question}
    </Screen>
  );
}

function Earlier({ grades, today }: Pick<Parameters<typeof GradeHistory>[0], 'grades' | 'today'>) {
  if (grades.length === 0) return null;
  return (
    <Section title="Earlier grades">
      <GradeHistory grades={grades} today={today} />
    </Section>
  );
}
