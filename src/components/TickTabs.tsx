import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { colors, corners, spacing, touch } from '@/theme';

type Tab = { key: string; name: string; done: boolean; selected: boolean; onPress: () => void };

/** The parts of a form that are filled in one after the other, with a tick on the ones that are done. */
export function TickTabs({ tabs }: { tabs: readonly Tab[] }) {
  return (
    <View accessibilityRole="tablist" style={styles.tabs}>
      {tabs.map(({ key, name, done, selected, onPress }) => (
        <Pressable
          key={key}
          accessibilityRole="tab"
          accessibilityLabel={done ? `${name}, recorded` : name}
          accessibilityState={{ selected }}
          onPress={() => !selected && onPress()}
          style={({ pressed }) => [styles.tab, selected && styles.selected, pressed && styles.pressed]}>
          <AppText variant="control" weight={selected ? 'semibold' : 'medium'} color={selected ? colors.pen : colors.quiet} style={styles.name}>
            {name}
          </AppText>
          {done && <Icon name="tick" color={selected ? colors.pen : colors.quiet} size={18} />}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  tab: {
    flexGrow: 1,
    maxWidth: '100%', // so that a long name wraps
    minHeight: touch.target,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.s,
    borderRadius: corners.control,
    borderWidth: 1,
    borderColor: colors.edge,
    backgroundColor: colors.card,
  },
  name: { flexShrink: 1 },
  selected: { backgroundColor: colors.penTint, borderColor: colors.pen },
  pressed: { opacity: 0.7 },
});
