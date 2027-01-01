import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { colors, corners, line, spacing, touch } from '@/theme';

type Props = {
  label: string;
  /** Small text under the label, such as how long ago a juz was heard. */
  caption?: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel: string;
};

/** One of a set of choices in words, such as a class or a kind of lesson. It is filled when it is chosen. */
export function Tile({ label, caption, selected, onPress, disabled = false, accessibilityLabel }: Props) {
  const color = selected ? colors.paper : disabled ? colors.quiet : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, disabled && styles.disabled, selected && styles.selected, pressed && styles.pressed]}>
      <AppText variant="control" weight="medium" color={color} style={styles.text}>
        {label}
      </AppText>
      {caption !== undefined && (
        <AppText variant="small" color={color} style={styles.text}>
          {caption}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    minWidth: touch.target,
    minHeight: touch.target,
    borderRadius: corners.round,
    borderWidth: line.thread,
    borderColor: colors.thread,
    backgroundColor: colors.paper,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { textAlign: 'center' },
  selected: { backgroundColor: colors.thread },
  disabled: { borderColor: colors.faint },
  pressed: { opacity: 0.7 },
});
