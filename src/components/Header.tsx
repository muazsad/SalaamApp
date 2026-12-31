import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { spacing } from '@/theme';

type Props = { title: string; before?: ReactNode; after?: ReactNode };

/** The top of a screen: its title, with room for a button on either side. */
export function Header({ title, before, after }: Props) {
  return (
    <View style={styles.row}>
      {before}
      <AppText variant="title" weight="semibold" accessibilityRole="header" style={styles.title}>
        {title}
      </AppText>
      {after}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  title: { flex: 1 },
});
