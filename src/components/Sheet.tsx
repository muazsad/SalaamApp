import { createContext, type PropsWithChildren, type ReactNode, use, useLayoutEffect } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { testSite } from '@/features/test-site';
import { colors, spacing, touch } from '@/theme';

type Props = PropsWithChildren<{
  title: string;
  onClose: () => void;
  onShow?: () => void;
  /** Stays in view under the scrolling part, such as a Done button. */
  footer?: ReactNode;
}>;

/**
 * Told when a sheet opens and when it closes. What is typed or chosen in a sheet is not in the form under
 * it yet, so a form that changes by itself has to wait until they are all closed.
 */
export const SheetWatcher = createContext<(isOpen: boolean) => void>(() => {});

/** A page that slides over the screen for one question, and gives the screen back unchanged. */
export function Sheet({ title, onClose, onShow, footer, children }: Props) {
  const tell = use(SheetWatcher);
  useLayoutEffect(() => {
    tell(true);
    return () => tell(false);
  }, [tell]);
  return (
    <Modal animationType="slide" onRequestClose={onClose} onShow={onShow}>
      {testSite && <testSite.Banner />}
      <SafeAreaProvider>
        <SafeAreaView style={styles.screen}>
          <View style={styles.header}>
            <AppText variant="heading" weight="semibold" accessibilityRole="header" style={styles.title}>
              {title}
            </AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
              <Icon name="close" color={colors.pen} />
            </Pressable>
          </View>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
            {children}
          </ScrollView>
          {footer !== undefined && <View style={styles.footer}>{footer}</View>}
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.l, gap: spacing.s },
  title: { flex: 1 },
  close: { minWidth: touch.target + spacing.l, minHeight: touch.target, alignItems: 'center', justifyContent: 'center' },
  scroll: { flex: 1 },
  content: { padding: spacing.l, gap: spacing.l },
  footer: { padding: spacing.l, borderTopWidth: 1, borderColor: colors.rule, backgroundColor: colors.card },
  pressed: { opacity: 0.7 },
});
