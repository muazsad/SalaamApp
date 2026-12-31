import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { colors, corners, spacing, touch } from '@/theme';

type Props = {
  label: string;
  onPress: () => void;
  kind?: 'main' | 'plain';
  disabled?: boolean;
};

export function Button({ label, onPress, kind = 'main', disabled = false }: Props) {
  const isMain = kind === 'main';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        isMain ? styles.main : styles.plain,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}>
      <AppText
        variant="control"
        weight="semibold"
        color={disabled ? colors.quiet : isMain ? colors.card : colors.pen}
        style={styles.label}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: touch.target,
    borderRadius: corners.control,
    borderWidth: 1,
    paddingHorizontal: spacing.l,
    paddingVertical: spacing.m,
    alignItems: 'center',
    justifyContent: 'center',
  },
  main: { backgroundColor: colors.pen, borderColor: colors.pen },
  plain: { backgroundColor: colors.card, borderColor: colors.edge },
  disabled: { backgroundColor: colors.paper, borderColor: colors.edge },
  pressed: { opacity: 0.7 },
  label: { textAlign: 'center' },
});
