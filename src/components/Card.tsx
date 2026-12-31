import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { colors, corners, spacing } from '@/theme';

type Props = PropsWithChildren<{ title?: string }>;

export function Card({ title, children }: Props) {
  return (
    <View style={styles.card}>
      {title !== undefined && (
        <AppText variant="heading" weight="semibold" accessibilityRole="header">
          {title}
        </AppText>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderColor: colors.rule,
    borderWidth: 1,
    borderRadius: corners.card,
    padding: spacing.l,
    gap: spacing.m,
  },
});
