import { useRouter } from 'expo-router';

import { AppText } from '@/components/AppText';
import { Section } from '@/components/Section';
import { ErrorState } from '@/components/ErrorState';
import { Header } from '@/components/Header';
import { Loading } from '@/components/Loading';
import { Screen } from '@/components/Screen';
import { SchoolReports } from '@/features/absences/components/SchoolReports';
import { AccountButton } from '@/features/auth/components/AccountButton';
import { LowGrades } from '@/features/grades/components/LowGrades';
import { NameRow } from '@/features/recitations/components/StudentRow';
import { NotHere } from '@/features/students/components/NotHere';
import { type SchoolProps, WithSchool } from '@/features/students/components/WithSchool';
import { usePullToRefresh, useStudents } from '@/features/students/hooks';
import { EarlyWarnings } from '@/features/warnings/components/EarlyWarnings';
import { now } from '@/lib/clock';
import { dayText } from '@/lib/dates';

import { useTodaysSummary } from '../hooks';
import { isDone, noSchoolText, progressText } from '../wording';

const TITLE = 'Summary';

/** Today's problems, and what teachers still have to enter. For admins only. */
export function SummaryScreen() {
  return (
    <WithSchool aboveTabs title={TITLE} after={<AccountButton />}>
      {(props) => <Summary {...props} />}
    </WithSchool>
  );
}

function Summary({ school, today }: SchoolProps) {
  const router = useRouter();
  const students = useStudents(school, today);
  const { refreshing, refresh } = usePullToRefresh();
  const open = (studentId: string) => router.push({ pathname: '/staff/students/[studentId]', params: { studentId, from: 'summary' } });
  return (
    <Screen aboveTabs onRefresh={refresh} refreshing={refreshing}>
      <Header title={TITLE} after={<AccountButton />} line={dayText(today)} />
      {students.data && <SchoolReports students={students.data} classes={school.classes} today={today} />}
      <StillToEnter school={school} today={today} />
      {students.isError && (
        <ErrorState message="Could not load the students. Check the connection and try again." onRetry={() => void students.refetch()} />
      )}
      {students.isPending && <Loading />}
      {students.data && (
        <>
          <NotHere
            students={students.data}
            classes={school.classes}
            onOpen={open}
            onCorrect={(classId) => router.push({ pathname: '/staff/attendance', params: { classId, from: 'summary' } })}
          />
          <EarlyWarnings students={students.data} onOpen={open} />
          <LowGrades students={students.data} onOpen={open} />
        </>
      )}
    </Screen>
  );
}

function StillToEnter({ school, today }: SchoolProps) {
  const router = useRouter();
  const summary = useTodaysSummary(today);
  if (!summary.data) {
    return summary.isError ? (
      <ErrorState message="Could not load what is still to enter. Check the connection and try again." onRetry={() => void summary.refetch()} />
    ) : (
      <Loading />
    );
  }
  const noSchool = noSchoolText(summary.data, school.school_days, today);
  if (noSchool !== null) return <AppText>{noSchool}</AppText>;
  const left = summary.data.classes.filter((one) => !isDone(one));
  if (left.length === 0) return <AppText>Attendance and lessons are entered for every class.</AppText>;
  return (
    <Section rows title="Still to enter">
      {left.map((one) => (
        <NameRow
          key={one.class_id}
          name={one.class}
          line={progressText(one)}
          onPress={() => router.navigate({ pathname: '/staff/record', params: { classId: one.class_id, opened: String(now().getTime()) } })}
        />
      ))}
    </Section>
  );
}
