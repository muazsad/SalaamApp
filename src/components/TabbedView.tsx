import type { Href } from 'expo-router';
import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabButton } from '@/components/TabButton';
import { colors } from '@/theme';

type Props = { tabs: readonly { name: string; href: Href; label: string }[] };

/** Room for the longest word on a tab, in normal-size text. */
const TAB_NEEDS = 80;
/** Room for a bead beside that word. */
const BESIDE_NEEDS = 125;

/** The first screens of a view, with a bar at the bottom to go from one to the other. */
export function TabbedView({ tabs }: Props) {
  const { bottom } = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const each = width / fontScale / tabs.length;
  const wraps = each < TAB_NEEDS; // with large text the bar takes a second line
  return (
    <Tabs>
      <TabSlot style={styles.screens} />
      <TabList style={[styles.bar, wraps && styles.wraps, { paddingBottom: bottom }]}>
        {tabs.map(({ name, href, label }) => (
          <TabTrigger key={name} name={name} href={href} asChild>
            <TabButton label={label} beside={wraps || each >= BESIDE_NEEDS} wide={wraps} />
          </TabTrigger>
        ))}
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  screens: { flex: 1 }, // otherwise a long screen pushes the bar off the phone
  bar: { backgroundColor: colors.paper, borderTopWidth: 1, borderColor: colors.wash },
  wraps: { flexWrap: 'wrap' },
});
