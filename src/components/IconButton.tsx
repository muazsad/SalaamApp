import { Pressable, StyleSheet } from 'react-native';

import { Icon } from '@/components/Icon';
import { colors, touch } from '@/theme';

type Props = Pick<Parameters<typeof Icon>[0], 'name'> & { label: string; onPress: () => void; disabled?: boolean };

/** A button that is only an icon, such as the ones in a header. The label is for screen readers. */
export function IconButton({ name, label, onPress, disabled = false }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      <Icon name={name} color={disabled ? colors.edge : colors.pen} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minWidth: touch.target, minHeight: touch.target, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
