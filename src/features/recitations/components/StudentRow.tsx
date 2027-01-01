import { Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { useStacked } from '@/components/useStacked';
import { colors, line as threadLine, spacing, touch } from '@/theme';

import { awayText, isAway, isNew, partName, partsOf, recordOf, rowLabel } from '../lesson';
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
 * One student in the class list, with a bead for each part of the lesson. A tap anywhere opens the
 * record form, unless the student is away. A new student has to be set up first, on the student page.
 * The arrow always opens that page.
 */
export function StudentRow({ student, onRecord, onStudent }: Props) {
  const stacked = useStacked();
  if (isAway(student)) return <NameRow name={student.full_name} line={awayText(student)} onArrow={onStudent} />;
  if (isNew(student)) return <NameRow name={student.full_name} line="Not set up yet" onPress={onStudent} onArrow={onStudent} />;
  const parts = partsOf(student);
  const marks = parts.map((part) => ({ name: partName(part, parts), result: recordOf(student, part)?.result ?? null }));
  const all = parts.some(({ kind }) => kind === 'dhor') ? marks : [...marks, { name: 'Dhor', result: 'none' as const }];
  return (
    <NameRow name={student.full_name} label={rowLabel(student)} onPress={onRecord} onArrow={onStudent}>
      <View style={stacked ? styles.under : styles.marks}>
        {all.map((mark, n) => (
          <Fragment key={mark.name}>
            {n > 0 && !stacked && <View style={styles.thread} />}
            <PartMark {...mark} />
          </Fragment>
        ))}
      </View>
    </NameRow>
  );
}

type NameRowProps = {
  name: string;
  line?: string;
  /** What a screen reader says. The name and the line by default. */
  label?: string;
  /** A row without it cannot be tapped. */
  onPress?: () => void;
  /** Makes the arrow a button of its own, which opens the student page. */
  onArrow?: () => void;
  children?: ReactNode;
};

/** A name to tap, with what there is to say about it. */
export function NameRow({ name, line, label, onPress, onArrow, children }: NameRowProps) {
  const row = (
    <Pressable
      accessible
      accessibilityRole={onPress && 'button'}
      accessibilityLabel={label ?? (line ? `${name}, ${line}` : name)}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, onArrow && styles.beside, pressed && styles.pressed]}>
      <View style={styles.body}>
        <AppText variant="name" color={onPress ? colors.ink : colors.quiet}>
          {name}
        </AppText>
        {line !== undefined && <AppText color={colors.quiet}>{line}</AppText>}
        {children}
      </View>
      {onPress && !onArrow && <Icon name="forward" color={colors.thread} size={18} />}
    </Pressable>
  );
  if (!onArrow) return row;
  return (
    <View style={styles.withArrow}>
      {row}
      <IconButton name="forward" size={18} label={`${name}, open the student page`} onPress={onArrow} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: touch.target, flexDirection: 'row', alignItems: 'center', gap: spacing.m, paddingVertical: spacing.s },
  withArrow: { flexDirection: 'row', alignItems: 'center', marginRight: -spacing.m }, // the arrow, not the room around it, ends at the edge
  beside: { flex: 1 },
  body: { flex: 1, gap: spacing.xs },
  marks: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', rowGap: spacing.xs },
  under: { gap: spacing.xs },
  thread: { flexGrow: 1, flexShrink: 1, minWidth: spacing.xs, maxWidth: 40, height: threadLine.thread, marginHorizontal: spacing.xs, backgroundColor: colors.thread },
  pressed: { opacity: 0.7 },
});
