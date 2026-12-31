import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Header } from '@/components/Header';
import { Loading } from '@/components/Loading';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { attendanceState } from '@/features/attendance/status';
import { AccountButton } from '@/features/auth/components/AccountButton';
import { NameRow } from '@/features/recitations/components/StudentRow';
import { awayText, isAway, matches } from '@/features/recitations/lesson';
import { colors, spacing } from '@/theme';

import { usePullToRefresh, useStudents } from '../hooks';
import type { ListedStudent, SchoolClass } from '../types';
import { type SchoolProps, WithSchool } from './WithSchool';

const TITLE = 'Students';

/** The students of this teacher's classes, or of every class for an admin, and today's attendance. */
export function StudentsScreen() {
  return (
    <WithSchool aboveTabs title={TITLE} after={<AccountButton />}>
      {(props) => <StudentList {...props} />}
    </WithSchool>
  );
}

function StudentList({ school, today }: SchoolProps) {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const students = useStudents(school, today);
  const { refreshing, refresh } = usePullToRefresh();
  const open = (studentId: string) => router.push({ pathname: '/staff/students/[studentId]', params: { studentId } });

  const all = students.data ?? [];
  const found = all.filter(({ full_name }) => matches(full_name, search));
  const classes = school.classes.map((one) => ({ ...one, everyone: all.filter(({ class_id }) => class_id === one.id) }));

  return (
    <Screen aboveTabs onRefresh={refresh} refreshing={refreshing}>
      <Header title={TITLE} after={<AccountButton />} />
      {school.classes.length === 0 && <EmptyState title="You do not have a class yet." message="An admin can add you to one." />}
      {students.isError && (
        <ErrorState message="Could not load the students. Check the connection and try again." onRetry={() => void students.refetch()} />
      )}
      {students.isPending && <Loading />}
      {students.data && school.classes.length > 0 && (
        <>
          <Card title="Attendance today">
            {classes.map(({ everyone, ...one }) => (
              <ClassAttendance
                key={one.id}
                schoolClass={one}
                everyone={everyone}
                isOnlyClass={classes.length === 1}
                onOpen={() => router.push({ pathname: '/staff/attendance', params: { classId: one.id } })}
              />
            ))}
          </Card>
          <NotHere students={all} classes={school.classes} onOpen={open} />
          <TextField accessibilityLabel="Search for a student" placeholder="Search" value={search} onChangeText={setSearch} autoCorrect={false} />
          {all.length > 0 && found.length === 0 && <EmptyState title={`Nobody here is called "${search.trim()}".`} />}
          {classes.map(({ id, name, everyone }) => (
            <ClassSection
              key={id}
              title={`${name} (${everyone.length})`}
              students={found.filter(({ class_id }) => class_id === id)}
              isEmpty={everyone.length === 0}
              onOpen={open}
            />
          ))}
        </>
      )}
    </Screen>
  );
}

type ClassAttendanceProps = { schoolClass: SchoolClass; everyone: ListedStudent[]; isOnlyClass: boolean; onOpen: () => void };

function ClassAttendance({ schoolClass, everyone, isOnlyClass, onOpen }: ClassAttendanceProps) {
  if (everyone.length === 0) return <AppText color={colors.quiet}>{`${schoolClass.name}: no students yet`}</AppText>;
  const { taken, text } = attendanceState(everyone.map(({ attendance }) => attendance));
  const action = taken ? 'Correct attendance' : 'Take attendance';
  return (
    <View style={styles.class}>
      <AppText>{`${schoolClass.name}: ${text}`}</AppText>
      <Button kind={taken ? 'plain' : 'main'} label={isOnlyClass ? action : `${action}, ${schoolClass.name}`} onPress={onOpen} />
    </View>
  );
}

type NotHereProps = { students: ListedStudent[]; classes: SchoolClass[]; onOpen: (studentId: string) => void };

/** Who is absent or excused today, and how telling the parents went. At the top, because it may say to call. */
function NotHere({ students, classes, onOpen }: NotHereProps) {
  const away = students.filter(isAway);
  if (away.length === 0) return null;
  const nameOf = (classId: string) => classes.find(({ id }) => id === classId)?.name;
  return (
    <View style={styles.section}>
      <AppText variant="label" weight="semibold" color={colors.quiet} accessibilityRole="header">
        Not here today
      </AppText>
      {away.map((student) => (
        <NameRow
          key={student.id}
          name={student.full_name}
          line={classes.length > 1 ? `${awayText(student)} (${nameOf(student.class_id)})` : awayText(student)}
          onPress={() => onOpen(student.id)}
        />
      ))}
    </View>
  );
}

type ClassSectionProps = { title: string; students: ListedStudent[]; isEmpty: boolean; onOpen: (studentId: string) => void };

function ClassSection({ title, students, isEmpty, onOpen }: ClassSectionProps) {
  if (students.length === 0 && !isEmpty) return null; // the search found nobody here
  return (
    <View style={styles.section}>
      <AppText variant="label" weight="semibold" color={colors.quiet} accessibilityRole="header">
        {title}
      </AppText>
      {isEmpty && <AppText color={colors.quiet}>There are no students in this class yet.</AppText>}
      {students.map(({ id, full_name, current_juz }) => (
        <NameRow key={id} name={full_name} line={current_juz === null ? 'Not set up yet' : `Juz ${current_juz}`} onPress={() => onOpen(id)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  class: { gap: spacing.s },
  section: { gap: spacing.s },
});
