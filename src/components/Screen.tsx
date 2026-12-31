import type { PropsWithChildren } from 'react';
import { RefreshControl, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, spacing } from '@/theme';

type Props = PropsWithChildren<{
  /** Lists can be pulled down to load again. */
  onRefresh?: () => void;
  refreshing?: boolean;
  /** For a screen above a TabBar, which keeps clear of the bottom edge of the phone by itself. */
  aboveTabs?: boolean;
}>;

/** The background of every screen. It scrolls, so large text is never cut off. */
export function Screen({ children, onRefresh, refreshing = false, aboveTabs = false }: Props) {
  return (
    <SafeAreaView style={styles.screen} edges={aboveTabs ? ['top', 'left', 'right'] : undefined}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={onRefresh && <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { padding: spacing.l, gap: spacing.l },
});
