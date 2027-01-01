import type { PropsWithChildren, ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AboveKeyboard } from '@/components/AboveKeyboard';
import { useOneScroll } from '@/components/useStacked';
import { colors, spacing } from '@/theme';

type Props = PropsWithChildren<{
  /** Lists can be pulled down to load again. */
  onRefresh?: () => void;
  refreshing?: boolean;
  /** For a screen above a TabBar, which keeps clear of the bottom edge of the phone by itself. */
  aboveTabs?: boolean;
  /** Stays in view under a long list, such as Save. With large text it comes after the list. */
  footer?: ReactNode;
}>;

/** The background of every screen. It scrolls, so large text is never cut off. */
export function Screen({ children, onRefresh, refreshing = false, aboveTabs = false, footer }: Props) {
  const oneScroll = useOneScroll();
  return (
    <SafeAreaView style={styles.screen} edges={aboveTabs ? ['top', 'left', 'right'] : undefined}>
      <AboveKeyboard>
        <ScrollView
          contentContainerStyle={styles.content}
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={onRefresh && <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
          {children}
          {oneScroll && footer}
        </ScrollView>
        {Boolean(footer) && !oneScroll && <View style={styles.footer}>{footer}</View>}
      </AboveKeyboard>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { padding: spacing.l, gap: spacing.l },
  footer: { paddingHorizontal: spacing.l, paddingVertical: spacing.m, borderTopWidth: 1, borderColor: colors.wash },
});
