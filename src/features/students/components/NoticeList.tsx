import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { TextLink } from '@/components/TextLink';
import { NameRow } from '@/features/recitations/components/StudentRow';
import { colors, spacing } from '@/theme';

const AT_FIRST = 5; // more would push everything under it off the screen

export type Notice = { studentId: string; text: string };

type Props = {
  title: string;
  notices: readonly Notice[];
  /** Everyone at the school. A notice about someone else is left out. */
  students: readonly { id: string; full_name: string }[];
  onOpen: (studentId: string) => void;
};

/** Students an admin should look at, each with the reason. Nothing at all when there are none. */
export function NoticeList({ title, notices, students, onOpen }: Props) {
  const [all, setAll] = useState(false);
  const found = notices.flatMap(({ studentId, text }) => {
    const student = students.find(({ id }) => id === studentId);
    return student ? [{ studentId, text, name: student.full_name }] : [];
  });
  if (found.length === 0) return null;
  return (
    <View style={styles.section}>
      <AppText variant="label" weight="semibold" color={colors.quiet} accessibilityRole="header">
        {title}
      </AppText>
      {found.slice(0, all ? undefined : AT_FIRST).map(({ studentId, name, text }) => (
        <NameRow key={studentId} name={name} line={text} onPress={() => onOpen(studentId)} />
      ))}
      {!all && found.length > AT_FIRST && <TextLink label={`Show all ${found.length}`} onPress={() => setAll(true)} />}
    </View>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.s } });
