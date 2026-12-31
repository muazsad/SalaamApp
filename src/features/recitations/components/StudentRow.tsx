import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { colors, corners, spacing, touch } from '@/theme';

import { awayText, isAway, isNew, partName, partsLeft, partsOf, recordOf, rowLabel } from '../lesson';
import type { Student } from '../types';
import { PartMark } from './PartMark';

type Props = {
  student: Student;
  /** Opens the record form. */
  onRecord: () => void;
  /** Opens the student page. */
  onStudent: () => void;
};

/**
 * One student in the class list. A tap anywhere opens the record form, unless the student is away. A
 * new student has to be set up first, on the student page. The arrow always opens that page.
 */
export function StudentRow({ student, onRecord, onStudent }: Props) {
  if (isAway(student)) return <NameRow name={student.full_name} line={awayText(student)} onArrow={onStudent} />;
  if (isNew(student)) return <NameRow name={student.full_name} line="Not set up yet" onPress={onStudent} onArrow={onStudent} />;
  const parts = partsOf(student);
  return (
    <NameRow name={student.full_name} label={rowLabel(student)} done={partsLeft(student).length === 0} onPress={onRecord} onArrow={onStudent}>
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
  /** Shows a small arrow that opens the student page. It is a button of its own, next to the row's. */
  onArrow?: () => void;
  children?: ReactNode;
};

export function NameRow({ name, line, label, done = false, onPress, onArrow, children }: NameRowProps) {
  const row = (
    <Pressable
      accessible
      accessibilityRole={onPress && 'button'}
      accessibilityLabel={label ?? (line ? `${name}, ${line}` : name)}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, onArrow ? styles.beside : [styles.card, !onPress && styles.away], pressed && styles.pressed]}>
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
  if (!onArrow) return row;
  return (
    <View style={[styles.card, styles.withArrow, !onPress && styles.away]}>
      {row}
      <IconButton name="forward" label={`${name}, open the student page`} onPress={onArrow} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: touch.target,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    padding: spacing.m,
  },
  card: {
    borderRadius: corners.card,
    borderWidth: 1,
    borderColor: colors.rule,
    backgroundColor: colors.card,
  },
  away: { backgroundColor: colors.paper },
  withArrow: { flexDirection: 'row', alignItems: 'center' },
  beside: { flex: 1, paddingRight: 0 },
  body: { flex: 1, gap: spacing.s },
  marks: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s },
  pressed: { opacity: 0.7 },
});
