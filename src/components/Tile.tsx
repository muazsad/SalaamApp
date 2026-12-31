import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { colors, corners, spacing, touch } from '@/theme';

type Props = {
  label: string;
  /** Small text under the label, such as the lines up to this ayah. */
  caption?: string;
  selected: boolean;
  onPress: () => void;
  /** What a screen reader says, such as "Ayah 76, 6 lines". */
  accessibilityLabel: string;
};

/** A small choice in a row or grid, such as an ayah or a quarter of a juz. */
export function Tile({ label, caption, selected, onPress, accessibilityLabel }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        selected && styles.selected,
        pressed && styles.pressed,
      ]}>
      <AppText variant="control" weight="semibold" color={selected ? colors.pen : colors.ink} style={styles.text}>
        {label}
      </AppText>
      {caption !== undefined && (
        <AppText variant="small" color={selected ? colors.pen : colors.quiet} style={styles.text}>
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
    borderRadius: corners.control,
    borderWidth: 1,
    borderColor: colors.edge,
    backgroundColor: colors.card,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { textAlign: 'center' },
  selected: { backgroundColor: colors.penTint, borderColor: colors.pen },
  pressed: { opacity: 0.7 },
});
