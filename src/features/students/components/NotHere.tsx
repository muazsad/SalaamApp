import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { NameRow } from '@/features/recitations/components/StudentRow';
import { awayText, isAway } from '@/features/recitations/lesson';
import { colors, spacing } from '@/theme';

import type { ListedStudent, SchoolClass } from '../types';

type Props = {
  students: ListedStudent[];
  classes: SchoolClass[];
  onOpen: (studentId: string) => void;
  onCorrect: (classId: string) => void;
};

/**
 * Who is absent or excused today, and how telling the parents went. At the top, because it may say to
 * call. A message about an absence leads an admin here, so this is also where it can be corrected.
 */
export function NotHere({ students, classes, onOpen, onCorrect }: Props) {
  const away = students.filter(isAway);
  if (away.length === 0) return null;
  const ofClasses = classes.filter(({ id }) => away.some(({ class_id }) => class_id === id));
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
      {ofClasses.map(({ id, name }) => (
        <Button key={id} kind="plain" label={classes.length > 1 ? `Correct attendance, ${name}` : 'Correct attendance'} onPress={() => onCorrect(id)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.s } });
