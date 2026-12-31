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
  /** Puts "no" first. For a second question, so that a double tap cannot answer both. */
  noFirst?: boolean;
};

/** Asks before something is lost. "No" stands out, and is also what the phone's back button means. */
export function Question({ title, message, yes, no, onYes, onNo, noFirst = false }: Props) {
  const answers = [<Button key="yes" kind="plain" label={yes} onPress={onYes} />, <Button key="no" label={no} onPress={onNo} />];
  return (
    <Modal transparent animationType="fade" onRequestClose={onNo}>
      <View style={styles.shade}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.box}>
          <AppText variant="heading" weight="semibold" accessibilityRole="header">
            {title}
          </AppText>
          {message !== undefined && <AppText>{message}</AppText>}
          {noFirst ? answers.reverse() : answers}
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
