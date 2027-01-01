import { StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/theme';

/** A bar that is filled up to a part between 0 and 1. The row it stands in says the number. */
export function Bar({ part }: { part: number }) {
  return (
    <View style={styles.track}>
      <View style={[styles.bar, { width: `${part * 100}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: spacing.s, borderRadius: spacing.xs, backgroundColor: colors.paper },
  bar: { height: spacing.s, borderRadius: spacing.xs, backgroundColor: colors.pen },
});
