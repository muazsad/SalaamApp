import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { colors, corners, spacing, touch } from '@/theme';

import { partName, recordOf, samePart } from '../lesson';
import type { Part, Student } from '../types';

type Props = { student: Student; parts: readonly Part[]; current: Part; onChoose: (part: Part) => void };

/** The parts of the lesson, with a tick on the ones that are done. */
export function PartTabs({ student, parts, current, onChoose }: Props) {
  return (
    <View accessibilityRole="tablist" style={styles.tabs}>
      {parts.map((part) => {
        const name = partName(part, parts);
        const done = recordOf(student, part) !== null;
        const selected = samePart(part, current);
        return (
          <Pressable
            key={name}
            accessibilityRole="tab"
            accessibilityLabel={done ? `${name}, recorded` : name}
            accessibilityState={{ selected }}
            onPress={() => !selected && onChoose(part)}
            style={({ pressed }) => [styles.tab, selected && styles.selected, pressed && styles.pressed]}>
            <AppText variant="control" weight={selected ? 'semibold' : 'medium'} color={selected ? colors.pen : colors.quiet}>
              {name}
            </AppText>
            {done && <Icon name="tick" color={selected ? colors.pen : colors.quiet} size={18} />}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  tab: {
    flexGrow: 1,
    minHeight: touch.target,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.s,
    borderRadius: corners.control,
    borderWidth: 1,
    borderColor: colors.edge,
    backgroundColor: colors.card,
  },
  selected: { backgroundColor: colors.penTint, borderColor: colors.pen },
  pressed: { opacity: 0.7 },
});
