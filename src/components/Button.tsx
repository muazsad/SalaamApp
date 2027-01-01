import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { useStacked } from '@/components/useStacked';
import { colors, corners, line, spacing, touch } from '@/theme';

type Props = {
  label: string;
  onPress: () => void;
  kind?: 'main' | 'plain';
  disabled?: boolean;
};

export function Button({ label, onPress, kind = 'main', disabled = false }: Props) {
  const isMain = kind === 'main';
  const stacked = useStacked();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        stacked && styles.narrow,
        isMain ? styles.main : styles.plain,
        disabled && (isMain ? styles.mainOff : styles.plainOff),
        pressed && styles.pressed,
      ]}>
      <AppText variant="control" weight="semibold" color={disabled ? colors.quiet : isMain ? colors.paper : colors.thread} style={styles.label}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: touch.target,
    borderRadius: corners.round,
    borderWidth: line.thread,
    paddingHorizontal: spacing.l,
    paddingVertical: spacing.s,
    alignItems: 'center',
    justifyContent: 'center',
  },
  narrow: { paddingHorizontal: spacing.xs }, // at the largest text sizes a long word needs all of it
  main: { backgroundColor: colors.thread, borderColor: colors.thread },
  plain: { backgroundColor: colors.paper, borderColor: colors.thread },
  mainOff: { backgroundColor: colors.wash, borderColor: colors.wash },
  plainOff: { borderColor: colors.faint },
  pressed: { opacity: 0.7 },
  label: { textAlign: 'center' },
});
