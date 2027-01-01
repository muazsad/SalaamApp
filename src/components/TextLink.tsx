import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { colors, touch } from '@/theme';

type Props = {
  label: string;
  /** For a screen reader, when the label does not say what a tap does. */
  hint?: string;
  onPress: () => void;
  disabled?: boolean;
  role?: 'button' | 'link';
};

/** Something small to tap that must not look like the main button. */
export function TextLink({ label, hint, onPress, disabled = false, role = 'button' }: Props) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityHint={hint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
      <AppText variant="control" weight="medium" color={disabled ? colors.quiet : colors.pen}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: touch.target, justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
