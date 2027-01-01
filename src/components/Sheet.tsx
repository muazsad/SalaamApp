import { createContext, type PropsWithChildren, type ReactNode, use, useLayoutEffect } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { AboveKeyboard } from '@/components/AboveKeyboard';
import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { useOneScroll } from '@/components/useStacked';
import { testSite } from '@/features/test-site';
import { colors, spacing, touch } from '@/theme';

type Props = PropsWithChildren<{
  title: string;
  onClose: () => void;
  /** Once the sheet is there, such as to start typing. */
  onShow?: () => void;
  /** Stays in view under the scrolling part, such as a Done button. With large text it comes after it. */
  footer?: ReactNode;
}>;

/**
 * Told when a sheet opens and when it closes. What is typed or chosen in a sheet is not in the form under
 * it yet, so a form that changes by itself has to wait until they are all closed.
 */
export const SheetWatcher = createContext<(isOpen: boolean) => void>(() => {});

/** Android opens no keyboard for a sheet that has only just come, and says nothing about it. */
const ANDROID_WAIT = 250;

/** A page that slides over the screen for one question, and gives the screen back unchanged. */
export function Sheet({ title, onClose, onShow, footer, children }: Props) {
  const oneScroll = useOneScroll(); // then only the way out stays at the top
  const tell = use(SheetWatcher);
  useLayoutEffect(() => {
    tell(true);
    return () => tell(false);
  }, [tell]);
  const heading = (
    <AppText variant="name" accessibilityRole="header" style={!oneScroll && styles.middle}>
      {title}
    </AppText>
  );
  return (
    <Modal animationType="slide" onRequestClose={onClose} onShow={() => void (Platform.OS === 'android' ? onShow && setTimeout(onShow, ANDROID_WAIT) : onShow?.())}>
      {testSite && <testSite.Banner />}
      <SafeAreaProvider>
        <SafeAreaView style={styles.screen}>
          <View style={styles.header}>
            <View style={styles.side} />
            {oneScroll ? <View style={styles.middle} /> : heading}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={({ pressed }) => [styles.side, styles.close, pressed && styles.pressed]}>
              <Icon name="close" color={colors.thread} />
            </Pressable>
          </View>
          <AboveKeyboard>
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={[styles.content, oneScroll && styles.underClose]}
              automaticallyAdjustKeyboardInsets
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag">
              {oneScroll && heading}
              {children}
              {oneScroll && footer}
            </ScrollView>
            {footer !== undefined && !oneScroll && <View style={styles.footer}>{footer}</View>}
          </AboveKeyboard>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  header: { flexDirection: 'row', alignItems: 'center' },
  middle: { flex: 1, textAlign: 'center' },
  side: { minWidth: touch.target + spacing.m },
  close: { minHeight: touch.target + spacing.s, alignItems: 'center', justifyContent: 'center' },
  scroll: { flex: 1 },
  content: { padding: spacing.l, gap: spacing.l },
  underClose: { paddingTop: 0 },
  footer: { padding: spacing.l, borderTopWidth: 1, borderColor: colors.wash },
  pressed: { opacity: 0.7 },
});
