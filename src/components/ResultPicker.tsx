import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { useStacked } from '@/components/useStacked';
import { colors, spacing, touch } from '@/theme';

export type Result = 'good' | 'mistakes' | 'fail';

const CHOICES = [
  { result: 'good', word: 'Good', icon: 'tick', fill: colors.good, tint: colors.goodTint, onFill: colors.paper, onTint: colors.good },
  { result: 'mistakes', word: 'Mistakes', icon: 'exclamation', fill: colors.mistakes, tint: colors.mistakesTint, onFill: colors.ink, onTint: colors.mistakesInk },
  { result: 'fail', word: 'Fail', icon: 'repeat', fill: colors.fail, tint: colors.failTint, onFill: colors.paper, onTint: colors.fail },
] as const;

type Props = { value: Result | null; onChange: (result: Result) => void };

/**
 * The three result buttons, the biggest beads in the app. All three are in full colour until one is
 * chosen. Then the chosen one keeps its colour and gets a dark ring, and the others fade to their tint.
 */
export function ResultPicker({ value, onChange }: Props) {
  const stacked = useStacked();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Result" style={[styles.group, stacked ? styles.column : styles.row]}>
      {CHOICES.map(({ result, word, icon, fill, tint, onFill, onTint }) => {
        const chosen = value === result;
        const full = chosen || value === null;
        const color = full ? onFill : onTint;
        const back = full ? fill : tint;
        return (
          <Pressable
            key={result}
            accessibilityRole="radio"
            accessibilityLabel={word}
            accessibilityState={{ checked: chosen }}
            onPress={() => onChange(result)}
            style={({ pressed }) => [
              styles.button,
              stacked ? styles.wide : styles.bead,
              { backgroundColor: back, borderColor: chosen ? colors.ink : back },
              pressed && styles.pressed,
            ]}>
            <Icon name={icon} color={color} size={24} thickness={3} />
            <AppText variant="heading" color={color}>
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
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  column: { flexDirection: 'column' },
  button: { minHeight: touch.result, borderRadius: 60, borderWidth: 4, alignItems: 'center', justifyContent: 'center' },
  bead: { flex: 1, maxWidth: 108, aspectRatio: 1 },
  wide: { flexDirection: 'row', flexWrap: 'wrap', alignContent: 'center', gap: spacing.s, padding: spacing.xs },
  pressed: { opacity: 0.7 },
});
