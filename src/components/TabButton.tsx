import type { TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { Bead } from '@/components/Thread';
import { colors, spacing, touch } from '@/theme';

type Props = Omit<TabTriggerSlotProps, 'ref'> & {
  label: string;
  /** Puts the bead beside the word, where there is room for it. */
  beside?: boolean;
  /** As wide as its word, instead of the same as the others. */
  wide?: boolean;
};

/**
 * One of the screens of a view, in the bar at the bottom. It goes inside `<TabTrigger asChild>`,
 * which fills in everything but the label.
 */
export function TabButton({ label, beside = false, wide = false, isFocused = false, href: _href, style: _style, children: _children, ...trigger }: Props) {
  return (
    <Pressable
      {...trigger}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
      style={({ pressed }) => [styles.tab, beside && styles.beside, wide ? styles.wide : styles.equal, pressed && styles.pressed]}>
      <Bead size={14} fill={isFocused ? colors.thread : undefined} />
      <AppText variant="label" weight={isFocused ? 'semibold' : 'regular'} color={isFocused ? colors.thread : colors.ink} style={styles.label}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  equal: { flex: 1 },
  wide: { flexGrow: 1 },
  tab: { minHeight: touch.target + spacing.xs, padding: spacing.s, gap: spacing.xs, alignItems: 'center', justifyContent: 'center' },
  beside: { flexDirection: 'row', gap: spacing.s },
  label: { textAlign: 'center' },
  pressed: { opacity: 0.7 },
});
