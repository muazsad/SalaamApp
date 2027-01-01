import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { colors, spacing } from '@/theme';

type Props = PropsWithChildren<{
  title?: string;
  /** For rows, which have room of their own. */
  rows?: boolean;
}>;

/** Things that belong together, under a heading. The heading and the space keep them apart from the rest. */
export function Section({ title, rows = false, children }: Props) {
  return (
    <View style={!rows && styles.section}>
      {title !== undefined && <SectionTitle>{title}</SectionTitle>}
      {children}
    </View>
  );
}

export function SectionTitle({ children }: { children: string }) {
  return (
    <AppText variant="heading" color={colors.thread} accessibilityRole="header" style={styles.title}>
      {children}
    </AppText>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.m },
  title: { textAlign: 'center' },
});
