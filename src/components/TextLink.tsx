import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { colors, touch } from '@/theme';

type Props = {
  label: string;
  /** For a screen reader, when the label does not say what a tap does. */
  hint?: string;
  onPress: () => void;
  disabled?: boolean;
  /** For the corner of a screen, beside its title. */
  small?: boolean;
  /** In the middle of the screen, where the headings are. */
  middle?: boolean;
  role?: 'button' | 'link';
};

/** Something small to tap that must not look like the main button. */
export function TextLink({ label, hint, onPress, disabled = false, small = false, middle = false, role = 'button' }: Props) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityHint={hint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.link, middle && styles.middle, pressed && styles.pressed]}>
      <AppText variant={small ? 'label' : 'control'} weight="medium" color={disabled ? colors.quiet : colors.thread} style={middle && styles.text}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { minWidth: touch.target, minHeight: touch.target, justifyContent: 'center' },
  middle: { alignItems: 'center' },
  text: { textAlign: 'center' },
  pressed: { opacity: 0.7 },
});
