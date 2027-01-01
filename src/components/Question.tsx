import { Modal, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { useStacked } from '@/components/useStacked';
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
  /** For an offer, where nothing can be lost. Makes "yes" stand out instead of "no". */
  isOffer?: boolean;
};

/** Asks before something is lost. "No" stands out, and is also what the phone's back button means. */
export function Question({ title, message, yes, no, onYes, onNo, noFirst = false, isOffer = false }: Props) {
  const stacked = useStacked();
  const answers = [
    <Button key="yes" kind={isOffer ? 'main' : 'plain'} label={yes} onPress={onYes} />,
    <Button key="no" kind={isOffer ? 'plain' : 'main'} label={no} onPress={onNo} />,
  ];
  return (
    <Modal transparent animationType="fade" onRequestClose={onNo}>
      <View style={[styles.shade, stacked && styles.narrow]}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.box}>
          <AppText variant="heading" accessibilityRole="header">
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
  shade: { flex: 1, justifyContent: 'center', padding: spacing.xl, backgroundColor: 'rgba(11, 37, 48, 0.5)' }, // ink, half clear
  narrow: { padding: spacing.m },
  scroll: { flexGrow: 0, borderRadius: corners.box, backgroundColor: colors.paper },
  box: { padding: spacing.l, gap: spacing.m },
});
