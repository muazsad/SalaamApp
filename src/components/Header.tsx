import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { useStacked } from '@/components/useStacked';
import { spacing } from '@/theme';

type Props = { title: string; before?: ReactNode; after?: ReactNode };

/**
 * The top of a screen: its title, with room for a button on either side. With large text the buttons
 * go above the title, so that a long word is not cut off.
 */
export function Header({ title, before, after }: Props) {
  const stacked = useStacked() && Boolean(before ?? after);
  const words = (
    <AppText variant="title" weight="semibold" accessibilityRole="header" style={!stacked && styles.title}>
      {title}
    </AppText>
  );
  if (stacked) {
    return (
      <View>
        <View style={styles.row}>
          {before}
          <View style={styles.title} />
          {after}
        </View>
        {words}
      </View>
    );
  }
  return (
    <View style={styles.row}>
      {before}
      {words}
      {after}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  title: { flex: 1 },
});
