import { Modal, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { colors, corners, spacing } from '@/theme';

type Props = {
  title: string;
  message?: string;
  yes: string;
  no: string;
  onYes: () => void;
  onNo: () => void;
};

/** Asks before something is lost. "No" stands out, and is also what the phone's back button means. */
export function Question({ title, message, yes, no, onYes, onNo }: Props) {
  return (
    <Modal transparent animationType="fade" onRequestClose={onNo}>
      <View style={styles.shade}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.box}>
          <AppText variant="heading" weight="semibold" accessibilityRole="header">
            {title}
          </AppText>
          {message !== undefined && <AppText>{message}</AppText>}
          <Button kind="plain" label={yes} onPress={onYes} />
          <Button label={no} onPress={onNo} />
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  shade: { flex: 1, justifyContent: 'center', padding: spacing.xl, backgroundColor: 'rgba(27, 35, 51, 0.5)' }, // ink, half clear
  scroll: { flexGrow: 0, borderRadius: corners.card, backgroundColor: colors.card },
  box: { padding: spacing.l, gap: spacing.m },
});
