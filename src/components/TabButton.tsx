import type { TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { colors, spacing, touch } from '@/theme';

/**
 * One of the screens of a view, in the bar at the bottom. It goes inside `<TabTrigger asChild>`,
 * which fills in everything but the label.
 */
export function TabButton({ label, isFocused = false, href: _href, style: _style, children: _children, ...trigger }: Omit<TabTriggerSlotProps, 'ref'> & { label: string }) {
  return (
    <Pressable
      {...trigger}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
      style={({ pressed }) => [styles.tab, isFocused && styles.open, pressed && styles.pressed]}>
      <AppText variant="control" weight="semibold" color={isFocused ? colors.pen : colors.quiet} style={styles.label}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tab: {
    flex: 1,
    minHeight: touch.target,
    padding: spacing.s,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: 3,
    borderColor: 'transparent',
  },
  open: { borderColor: colors.pen },
  label: { textAlign: 'center' },
  pressed: { opacity: 0.7 },
});
