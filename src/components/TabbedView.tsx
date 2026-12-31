import type { Href } from 'expo-router';
import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabButton } from '@/components/TabButton';
import { colors } from '@/theme';

type Props = { tabs: readonly { name: string; href: Href; label: string }[] };

/** The first screens of a view, with a bar at the bottom to go from one to the other. */
export function TabbedView({ tabs }: Props) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs>
      <TabSlot style={styles.screens} />
      <TabList style={[styles.bar, { paddingBottom: bottom }]}>
        {tabs.map(({ name, href, label }) => (
          <TabTrigger key={name} name={name} href={href} asChild>
            <TabButton label={label} />
          </TabTrigger>
        ))}
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  screens: { flex: 1 }, // otherwise a long screen pushes the bar off the phone
  bar: { backgroundColor: colors.card, borderTopWidth: 1, borderColor: colors.rule },
});
