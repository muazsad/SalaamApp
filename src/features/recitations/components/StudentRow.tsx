import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { colors, corners, spacing, touch } from '@/theme';

import { awayText, isAway, partName, partsLeft, partsOf, recordOf, rowLabel } from '../lesson';
import type { Student } from '../types';
import { PartMark } from './PartMark';

/** One student in the class list. A tap anywhere opens the record form, unless the student is away. */
export function StudentRow({ student, onPress }: { student: Student; onPress: () => void }) {
  if (isAway(student)) return <NameRow name={student.full_name} line={awayText(student)} />;
  const parts = partsOf(student);
  return (
    <NameRow name={student.full_name} label={rowLabel(student)} done={partsLeft(student).length === 0} onPress={onPress}>
      <View style={styles.marks}>
        {parts.map((part) => (
          <PartMark key={partName(part, parts)} name={partName(part, parts)} result={recordOf(student, part)?.result ?? null} />
        ))}
        {parts.every(({ kind }) => kind !== 'dhor') && <PartMark name="Dhor" result="none" />}
      </View>
    </NameRow>
  );
}

type NameRowProps = {
  name: string;
  line?: string;
  /** What a screen reader says. The name and the line by default. */
  label?: string;
  done?: boolean;
  /** A row without it cannot be tapped. */
  onPress?: () => void;
  children?: ReactNode;
};

export function NameRow({ name, line, label, done = false, onPress, children }: NameRowProps) {
  return (
    <Pressable
      accessible
      accessibilityRole={onPress && 'button'}
      accessibilityLabel={label ?? (line ? `${name}, ${line}` : name)}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, !onPress && styles.away, pressed && styles.pressed]}>
      <View style={styles.body}>
        <AppText variant="heading" weight="semibold" color={onPress ? colors.ink : colors.quiet}>
          {name}
        </AppText>
        {line !== undefined && (
          <AppText variant="label" color={colors.quiet}>
            {line}
          </AppText>
        )}
        {children}
      </View>
      {done && <Icon name="tick" color={colors.pen} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: touch.target,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    padding: spacing.m,
    borderRadius: corners.card,
    borderWidth: 1,
    borderColor: colors.rule,
    backgroundColor: colors.card,
  },
  away: { backgroundColor: colors.paper },
  body: { flex: 1, gap: spacing.s },
  marks: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s },
  pressed: { opacity: 0.7 },
});
