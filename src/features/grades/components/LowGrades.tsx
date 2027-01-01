import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { ErrorState } from '@/components/ErrorState';
import { TextLink } from '@/components/TextLink';
import { NameRow } from '@/features/recitations/components/StudentRow';
import { colors, spacing } from '@/theme';

import { useLowGrades } from '../hooks';
import { byStudent } from '../wording';

const AT_FIRST = 5; // the list of students starts under it

type Props = { students: readonly { id: string; full_name: string }[]; onOpen: (studentId: string) => void };

/** Whose last grade in a school class is under 70. For admins only: nobody else's screen may show or ask for it. */
export function LowGrades({ students, onOpen }: Props) {
  const low = useLowGrades();
  const [all, setAll] = useState(false);
  if (low.data === undefined) {
    if (!low.isError) return null;
    return <ErrorState message="Could not load the grades under 70. Check the connection and try again." onRetry={() => void low.refetch()} />;
  }
  const found = byStudent(low.data).flatMap((one) => {
    const student = students.find(({ id }) => id === one.studentId);
    return student ? [{ ...one, name: student.full_name }] : [];
  });
  if (found.length === 0) return null;
  return (
    <View style={styles.section}>
      <AppText variant="label" weight="semibold" color={colors.quiet} accessibilityRole="header">
        Grades under 70
      </AppText>
      {found.slice(0, all ? undefined : AT_FIRST).map(({ studentId, name, text }) => (
        <NameRow key={studentId} name={name} line={text} onPress={() => onOpen(studentId)} />
      ))}
      {!all && found.length > AT_FIRST && <TextLink label={`Show all ${found.length}`} onPress={() => setAll(true)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.s },
});
