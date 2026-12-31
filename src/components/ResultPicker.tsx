import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { colors, corners, spacing, touch } from '@/theme';

export type Result = 'good' | 'mistakes' | 'fail';

const CHOICES = [
  { result: 'good', word: 'Good', icon: 'tick', fill: colors.good, tint: colors.goodTint, onFill: colors.card, onTint: colors.good },
  { result: 'mistakes', word: 'Mistakes', icon: 'exclamation', fill: colors.mistakes, tint: colors.mistakesTint, onFill: colors.ink, onTint: colors.mistakesInk },
  { result: 'fail', word: 'Fail', icon: 'repeat', fill: colors.fail, tint: colors.failTint, onFill: colors.card, onTint: colors.fail },
] as const;

/** Below this width, measured in normal-size text, "Mistakes" no longer fits in a third of a row. */
const ROW_NEEDS = 340;

type Props = { value: Result | null; onChange: (result: Result) => void };

/**
 * The three result buttons, the biggest things on the record form. All three are in full colour
 * until one is chosen. Then the chosen one keeps its colour and gets a dark edge, and the others
 * fade to their tint.
 */
export function ResultPicker({ value, onChange }: Props) {
  const { width, fontScale } = useWindowDimensions();
  const stacked = width / fontScale < ROW_NEEDS;
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Result"
      style={[styles.group, stacked ? styles.column : styles.row]}>
      {CHOICES.map(({ result, word, icon, fill, tint, onFill, onTint }) => {
        const chosen = value === result;
        const full = chosen || value === null;
        const color = full ? onFill : onTint;
        return (
          <Pressable
            key={result}
            accessibilityRole="radio"
            accessibilityLabel={word}
            accessibilityState={{ checked: chosen }}
            onPress={() => onChange(result)}
            style={({ pressed }) => [
              styles.button,
              stacked ? styles.wideButton : styles.thirdButton,
              { backgroundColor: full ? fill : tint, borderColor: chosen ? colors.ink : full ? fill : colors.edge },
              pressed && styles.pressed,
            ]}>
            <Icon name={icon} color={color} />
            <AppText variant="heading" weight="semibold" color={color}>
              {word}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.s },
  row: { flexDirection: 'row' },
  column: { flexDirection: 'column' },
  button: {
    minHeight: touch.result,
    borderRadius: corners.control,
    borderWidth: 3,
    padding: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thirdButton: { flex: 1 },
  wideButton: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s },
  pressed: { opacity: 0.7 },
});
