import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Header } from '@/components/Header';
import { Loading } from '@/components/Loading';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { AccountButton } from '@/features/auth/components/AccountButton';
import { NameRow } from '@/features/recitations/components/StudentRow';
import { matches } from '@/features/recitations/lesson';
import { colors, spacing } from '@/theme';

import { usePullToRefresh, useStudents } from '../hooks';
import type { ListedStudent } from '../types';
import { NotHere } from './NotHere';
import { type SchoolProps, WithSchool } from './WithSchool';

const TITLE = 'Students';

/** The students of this teacher's classes, or of every class for an admin, and who is not here today. */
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
          <NotHere
            students={all}
            classes={school.classes}
            onOpen={open}
            onCorrect={(classId) => router.push({ pathname: '/staff/attendance', params: { classId } })}
          />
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
  section: { gap: spacing.s },
});
