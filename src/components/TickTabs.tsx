import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { Bead, Strand, useShapeSize } from '@/components/Thread';
import { useStacked } from '@/components/useStacked';
import { colors, spacing, touch } from '@/theme';

type Tab = { key: string; name: string; done: boolean; selected: boolean; onPress: () => void };

const SIZE = { open: 16, large: 26 };

/** The parts of a form that are filled in one after the other, as beads on a thread. A done one has a tick. */
export function TickTabs({ tabs }: { tabs: readonly Tab[] }) {
  const stacked = useStacked();
  const room = useShapeSize(SIZE.large);
  return (
    <View accessibilityRole="tablist" style={!stacked && styles.row}>
      {tabs.map(({ key, name, done, selected, onPress }, n) => {
        const bead = (
          <Bead size={selected || done ? SIZE.large : SIZE.open} fill={selected ? colors.thread : undefined}>
            {done && <Icon name="tick" color={selected ? colors.paper : colors.thread} size={SIZE.large * 0.6} thickness={3.4} />}
          </Bead>
        );
        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityLabel={done ? `${name}, recorded` : name}
            accessibilityState={{ selected }}
            onPress={() => !selected && onPress()}
            style={({ pressed }) => [stacked ? styles.under : styles.tab, pressed && styles.pressed]}>
            {stacked ? (
              <View style={[styles.first, { minWidth: room }]}>{bead}</View>
            ) : (
              <View style={[styles.thread, { minHeight: room }]}>
                <Strand hidden={n === 0} />
                {bead}
                <Strand hidden={n === tabs.length - 1} />
              </View>
            )}
            <AppText
              variant="control"
              weight={selected ? 'semibold' : 'regular'}
              color={selected ? colors.thread : colors.ink}
              style={stacked ? styles.beside : styles.name}>
              {name}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  tab: { flex: 1, minHeight: touch.target, alignItems: 'center' },
  under: { minHeight: touch.target, flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  first: { alignItems: 'center' },
  thread: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  name: { textAlign: 'center' },
  beside: { flex: 1 },
  pressed: { opacity: 0.7 },
});
