import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BackButton } from '@/components/BackButton';
import { Button } from '@/components/Button';
import { Section } from '@/components/Section';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Header } from '@/components/Header';
import { useLeaveGuard } from '@/components/LeaveGuard';
import { Loading } from '@/components/Loading';
import { Screen } from '@/components/Screen';
import { JuzSquares } from '@/features/children/components/JuzSquares';
import { SchoolGrades } from '@/features/grades/components/SchoolGrades';
import type { Day } from '@/lib/dates';
import { colors, spacing } from '@/theme';

import { paceAndFinish } from '../finish';
import { useDetails, usePullToRefresh, useSaveSetup, useStudents } from '../hooks';
import { punctuality } from '../punctual';
import { orderText, printText } from '../setup';
import type { List } from '../lists';
import type { ListedStudent, Setup, StudentDetails } from '../types';
import { History } from './History';
import { JuzTests } from './JuzTests';
import { SetupForm } from './SetupForm';
import { type SchoolProps, WithSchool } from './WithSchool';

/** The list it was opened from, which is where Back leads. */
type FromList = { list: List };

/** One student: the school grades, the set-up, the lessons week by week, the juz, the tests and the pace. */
export function StudentScreen({ studentId, list }: { studentId: string } & FromList) {
  return (
    <WithSchool title="Student" before={<BackButton to={list} />}>
      {(props) => <FindStudent studentId={studentId} list={list} {...props} />}
    </WithSchool>
  );
}

/** Only opens for a student in the list. A teacher may read their own child in another class as well. */
function FindStudent({ studentId, list, school, today }: SchoolProps & FromList & { studentId: string }) {
  const students = useStudents(school, today);
  const student = students.data?.find(({ id }) => id === studentId);
  if (student) return <StudentPage student={student} list={list} school={school} today={today} />;
  return (
    <Screen>
      <Header title="Student" before={<BackButton to={list} />} />
      {students.isPending && <Loading />}
      {students.isError && (
        <ErrorState message="Could not load the student. Check the connection and try again." onRetry={() => void students.refetch()} />
      )}
      {students.data && <EmptyState title="This student is not in your class." />}
    </Screen>
  );
}

function StudentPage({ student, list, school, today }: SchoolProps & FromList & { student: ListedStudent }) {
  const details = useDetails(student.id, today);
  const saveSetup = useSaveSetup(student.id, today);
  const { refreshing, refresh } = usePullToRefresh();
  const [changing, setChanging] = useState(false);
  const [edited, setEdited] = useState(false);
  const closeForm = () => {
    setChanging(false);
    setEdited(false);
    saveSetup.reset();
  };
  const setup = details.data?.setup;
  // A first set-up whose answer got lost shows as it was saved once the student loads again, without the form.
  const isFormOpen = changing || !setup;
  const guard = useLeaveGuard({
    edited: edited && isFormOpen,
    saving: saveSetup.isPending,
    message: `What you entered for ${student.full_name} will be lost.`,
    onLeave: closeForm,
  });

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <View>
        <Header title={student.full_name} before={<BackButton to={list} />} />
        <AppText color={colors.quiet}>{school.classes.find(({ id }) => id === student.class_id)?.name}</AppText>
      </View>
      <SchoolGrades studentId={student.id} today={today} list={list} />
      {details.isError && (
        <ErrorState message="Could not load the student. Check the connection and try again." onRetry={() => void details.refetch()} />
      )}
      {details.isPending && <Loading />}
      {details.data &&
        (setup && !isFormOpen ? (
          <SetupCard
            setup={setup}
            onChange={() => {
              saveSetup.reset();
              setChanging(true);
            }}
          />
        ) : (
          <SetupForm
            name={student.full_name}
            setup={details.data.setup}
            finished={details.data.finished.map(({ juz }) => juz)}
            sending={saveSetup.isPending}
            failed={saveSetup.isError}
            onEdited={setEdited}
            onSave={(toSave) => saveSetup.mutate(toSave, { onSuccess: closeForm })}
            onCancel={setup ? () => guard.askFirst(closeForm) : null}
          />
        ))}
      {details.data && <Attendance attendance={details.data.attendance} today={today} />}
      <History studentId={student.id} schoolDays={school.school_days} today={today} />
      {details.data && setup && (
        <>
          <JuzSquares childId={student.id} progress={{ finished: details.data.finished, current_juz: setup.current_juz }} today={today} />
          <JuzTests tests={details.data.tests} booked={details.data.booked} today={today} />
          <Pace details={details.data} setup={setup} studyDaysPerYear={school.study_days_per_year} today={today} />
        </>
      )}
      {guard.question}
    </Screen>
  );
}

function SetupCard({ setup, onChange }: { setup: Setup; onChange: () => void }) {
  return (
    <Section title="Set-up">
      <View>
        <AppText>{printText(setup)}</AppText>
        <AppText>{`Now in Juz ${setup.current_juz}`}</AppText>
        <AppText>{orderText(setup.surah_order)}</AppText>
      </View>
      <Button kind="plain" label="Change the set-up" onPress={onChange} />
    </Section>
  );
}

/** Of the same four weeks as the pace. */
function Attendance({ attendance, today }: Pick<StudentDetails, 'attendance'> & { today: Day }) {
  const found = punctuality(attendance, today);
  if (found === null) return null;
  return (
    <Section title="Attendance in the last four weeks">
      <AppText>{found.text}</AppText>
      {found.late.length > 0 && (
        <View>
          <AppText variant="label" weight="medium" color={colors.quiet}>
            Late on
          </AppText>
          {found.late.map(({ day, text }) => (
            <AppText key={day}>{text}</AppText>
          ))}
        </View>
      )}
    </Section>
  );
}

type PaceProps = { details: StudentDetails; setup: Setup; studyDaysPerYear: number; today: Day };

function Pace({ details, setup, studyDaysPerYear, today }: PaceProps) {
  const { pace, finish } = paceAndFinish({ ...details, setup, studyDaysPerYear, today });
  return (
    <Section title="Pace and estimated finish">
      {[
        ['Pace', pace],
        ['Estimated finish', finish],
      ].map(([label, text]) => (
        <View key={label} accessible accessibilityLabel={`${label}: ${text}`} style={styles.fact}>
          <AppText variant="label" weight="medium" color={colors.quiet}>
            {label}
          </AppText>
          <AppText>{text}</AppText>
        </View>
      ))}
      <AppText variant="label" color={colors.quiet}>
        Parents do not see this.
      </AppText>
    </Section>
  );
}

const styles = StyleSheet.create({ fact: { gap: spacing.xs } });
