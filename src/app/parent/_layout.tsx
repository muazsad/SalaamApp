import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabButton } from '@/components/TabButton';
import { useRememberView } from '@/features/auth/hooks';
import { ChosenChild } from '@/features/children/components/ChosenChild';
import { colors } from '@/theme';

// The view opens on the daily record, and the back button of an Android phone returns to it.
export const unstable_settings = { anchor: 'record/index' };

/** Every screen in this folder is for parents only. The guard is in AppStack. */
export default function ParentLayout() {
  useRememberView('parent');
  const { bottom } = useSafeAreaInsets();
  return (
    <ChosenChild>
      <Tabs>
        <TabSlot style={styles.screens} />
        <TabList style={[styles.bar, { paddingBottom: bottom }]}>
          <TabTrigger name="record" href="/parent/record" asChild>
            <TabButton label="Daily record" />
          </TabTrigger>
          <TabTrigger name="progress" href="/parent/progress" asChild>
            <TabButton label="Progress" />
          </TabTrigger>
        </TabList>
      </Tabs>
    </ChosenChild>
  );
}

const styles = StyleSheet.create({
  screens: { flex: 1 }, // otherwise a long screen pushes the bar off the phone
  bar: { backgroundColor: colors.card, borderTopWidth: 1, borderColor: colors.rule },
});
