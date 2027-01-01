import { Pressable, StyleSheet } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { colors, touch } from '@/theme';

type Props = { name: IconName; size?: number; label: string; onPress: () => void; disabled?: boolean };

/** A button that is only an icon, such as the ones in a header. The label is for screen readers. */
export function IconButton({ name, size, label, onPress, disabled = false }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      <Icon name={name} size={size} color={disabled ? colors.faint : colors.thread} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minWidth: touch.target, minHeight: touch.target, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
