import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BackButton } from '@/components/BackButton';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Header } from '@/components/Header';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { NameRow } from '@/features/recitations/components/StudentRow';
import { matches } from '@/features/recitations/lesson';
import { colors, spacing } from '@/theme';

import { hasLeft } from '../form';
import { useRefreshEveryone } from '../hooks';
import type { ManagedStudent } from '../types';
import { listed } from '../wording';
import { LoadProblem, type ManageProps, WithEveryone } from './WithEveryone';

const MANAGE = '/staff/manage';

export function ManageStudentsScreen() {
  return (
    <WithEveryone title="Manage students" back={MANAGE}>
      {(props) => <Students {...props} />}
    </WithEveryone>
  );
}

function Students({ everyone: { classes, students, people }, today }: ManageProps) {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const { refreshing, onRefresh } = useRefreshEveryone();

  const found = students.filter(({ full_name }) => matches(full_name, search));
  const here = found.filter((student) => !hasLeft(student, today));
  const parentsOf = ({ id }: ManagedStudent) => listed(people.filter(({ child_ids }) => child_ids.includes(id)).map(({ full_name }) => full_name));
  const sections = [
    ...classes.map(({ id, name }) => ({ title: name, students: here.filter(({ class_id }) => class_id === id) })),
    { title: 'Left the school', students: found.filter((student) => hasLeft(student, today)) },
  ].filter((section) => section.students.length > 0);

  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing}>
      <Header title="Manage students" before={<BackButton to={MANAGE} />} />
      <LoadProblem />
      {classes.length === 0 ? (
        <>
          <EmptyState title="Every student is in a class, so add a class first." />
          <Button label="Add a class" onPress={() => router.push('/staff/manage/classes/new')} />
        </>
      ) : (
        <Button label="Add a student" onPress={() => router.push('/staff/manage/students/new')} />
      )}
      {classes.length > 0 && students.length === 0 && <EmptyState title="There are no students yet." />}
      {students.length > 0 && <TextField accessibilityLabel="Search for a student" placeholder="Search" value={search} onChangeText={setSearch} autoCorrect={false} />}
      {students.length > 0 && found.length === 0 && <EmptyState title={`Nobody here is called "${search.trim()}".`} />}
      {sections.map((section) => (
        <View key={section.title} style={styles.section}>
          <AppText variant="label" weight="semibold" color={colors.quiet} accessibilityRole="header">
            {`${section.title} (${section.students.length})`}
          </AppText>
          {section.students.map((student) => (
            <NameRow
              key={student.id}
              name={student.full_name}
              line={parentsOf(student) || 'No parent yet'}
              onPress={() => router.push({ pathname: '/staff/manage/students/[studentId]', params: { studentId: student.id } })}
            />
          ))}
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.s } });
