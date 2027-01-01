import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { colors, spacing } from '@/theme';

/** Things that belong together, under a heading. The heading and the space keep them apart from the rest. */
export function Section({ title, children }: PropsWithChildren<{ title?: string }>) {
  return (
    <View style={styles.section}>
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
