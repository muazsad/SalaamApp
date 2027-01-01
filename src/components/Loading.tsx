import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/theme';

export function Loading() {
  return (
    <View style={styles.box}>
      <ActivityIndicator size="large" color={colors.thread} accessibilityLabel="Loading" />
    </View>
  );
}

const styles = StyleSheet.create({ box: { padding: spacing.xl } });
