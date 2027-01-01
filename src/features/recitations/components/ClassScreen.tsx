import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { DayButton } from '@/components/DayButton';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Grid } from '@/components/Grid';
import { Header } from '@/components/Header';
import { Loading } from '@/components/Loading';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { TextLink } from '@/components/TextLink';
import { Tile } from '@/components/Tile';
import { AccountButton } from '@/features/auth/components/AccountButton';
import { type SchoolProps, WithSchool } from '@/features/students/components/WithSchool';
import { usePullToRefresh } from '@/features/students/hooks';
import type { Day } from '@/lib/dates';
import { colors, spacing } from '@/theme';

import { useClassDay } from '../hooks';
import { classList, hereText, matches, partToOpen, SEARCH_FROM } from '../lesson';
import type { Student } from '../types';
import { DaySheet } from './DaySheet';
import { StudentRow } from './StudentRow';

const TODAY = "Today's class";
const LOAD_FAILED = 'Could not load the class. Check the connection and try again.';

/** The staff home: who still needs a lesson today. It opens on the first class, or on the one that is named. */
export function ClassScreen({ opensOn = null }: { opensOn?: string | null }) {
  return (
    <WithSchool aboveTabs title={TODAY} after={<AccountButton />}>
      {({ school, today }) => (school.classes.length === 0 ? <NoClass /> : <ClassList school={school} today={today} opensOn={opensOn} />)}
    </WithSchool>
  );
}

function NoClass() {
  return (
    <Screen aboveTabs>
      <Header title={TODAY} after={<AccountButton />} />
      <EmptyState title="You do not have a class yet." message="An admin can add you to one." />
    </Screen>
  );
}

function ClassList({ school, today, opensOn }: SchoolProps & { opensOn: string | null }) {
  const router = useRouter();
  const [chosenDay, setChosenDay] = useState<Day | null>(null); // null follows today, also past midnight
  const [chosenClass, setChosenClass] = useState(opensOn);
  const [choosingDay, setChoosingDay] = useState(false);
  const [search, setSearch] = useState('');
  const { refreshing, refresh } = usePullToRefresh();
  const day = chosenDay ?? today;
  // An admin can take the chosen class away from a teacher, or delete it.
  const { id: classId, name: className } = school.classes.find(({ id }) => id === chosenClass) ?? school.classes[0];
  const students = useClassDay({ classId, day, today, timeZone: school.time_zone });

  const open = (student: Student) => {
    const { kind, slot } = partToOpen(student);
    router.push({ pathname: '/staff/record/[studentId]', params: { studentId: student.id, classId, day, kind, slot } });
  };
  const openStudent = ({ id }: Student) => router.push({ pathname: '/staff/students/[studentId]', params: { studentId: id, from: 'record' } });
  const openAttendance = () => router.push({ pathname: '/staff/attendance', params: { classId, from: 'record', ...(day !== today && { day }) } });

  const all = students.data;
  const list = classList(all?.filter(({ full_name }) => matches(full_name, search)) ?? []);
  const here = all && hereText(all);
  const sections = [
    { title: 'Still to record', students: list.toDo },
    { title: 'Not set up yet', students: list.notSetUp },
    { title: 'Finished', students: list.finished },
    { title: 'Not here', students: list.away },
    ...list.others.map(({ title, rows }) => ({ title, students: rows })),
  ];

  return (
    <Screen aboveTabs onRefresh={refresh} refreshing={refreshing}>
      <View>
        <Header title={day === today ? TODAY : 'Earlier class'} after={<AccountButton />} />
        <DayButton day={day} onPress={() => setChoosingDay(true)} />
        {all && all.length > 0 && (here ? <TextLink label={`${className}: ${here}`} hint="Opens the attendance" onPress={openAttendance} /> : <AppText color={colors.quiet}>{className}</AppText>)}
      </View>
      {all && all.length > 0 && !here && <Button label="Take attendance" onPress={openAttendance} />}
      {day !== today && <Button kind="plain" label="Back to today" onPress={() => setChosenDay(null)} />}

      {school.classes.length > 1 && (
        <Grid cell={150} most={2}>
          {school.classes.map(({ id, name }) => (
            <Tile
              key={id}
              label={name}
              accessibilityLabel={name}
              selected={id === classId}
              onPress={() => {
                setChosenClass(id);
                setSearch('');
              }}
            />
          ))}
        </Grid>
      )}
      {all && all.length >= SEARCH_FROM && (
        <TextField accessibilityLabel="Search for a student" placeholder="Search" value={search} onChangeText={setSearch} autoCorrect={false} />
      )}

      {students.isError && <ErrorState message={LOAD_FAILED} onRetry={() => void students.refetch()} />}
      {students.isPending && <Loading />}
      {all?.length === 0 && <EmptyState title="There are no students in this class yet." />}
      {all && all.length > 0 && sections.every((one) => one.students.length === 0) && (
        <EmptyState title={`Nobody here is called "${search.trim()}".`} />
      )}

      {sections.map((one) => (
        <Section key={one.title} {...one} onRecord={open} onStudent={openStudent} />
      ))}

      {all && all.length > 0 && (
        <Button
          kind="plain"
          label="Record a juz test"
          onPress={() => router.push({ pathname: '/staff/record/juz-test', params: { classId, day } })}
        />
      )}
      {choosingDay && (
        <DaySheet
          title="Which day?"
          today={today}
          direction="earlier"
          chosen={day}
          onChoose={(chosen) => {
            setChosenDay(chosen === today ? null : chosen);
            setChoosingDay(false);
          }}
          onClose={() => setChoosingDay(false)}
        />
      )}
    </Screen>
  );
}

type SectionProps = { title: string; students: Student[]; onRecord: (student: Student) => void; onStudent: (student: Student) => void };

function Section({ title, students, onRecord, onStudent }: SectionProps) {
  if (students.length === 0) return null;
  return (
    <View style={styles.section}>
      <AppText variant="label" weight="semibold" color={colors.quiet} accessibilityRole="header">
        {`${title} (${students.length})`}
      </AppText>
      {students.map((student) => (
        <StudentRow key={student.id} student={student} onRecord={() => onRecord(student)} onStudent={() => onStudent(student)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.s },
});
