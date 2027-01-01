import { StyleSheet, View } from 'react-native';

import { colors, line } from '@/theme';

/** A thread with a thick part at the start, for a part between 0 and 1. The row it stands in says the number. */
export function Bar({ part }: { part: number }) {
  return (
    <View style={styles.track}>
      <View style={styles.thread} />
      <View style={[styles.bar, { width: `${part * 100}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: line.run, justifyContent: 'center' },
  thread: { height: line.thread, backgroundColor: colors.wash },
  bar: { position: 'absolute', height: line.run, borderRadius: line.run / 2, backgroundColor: colors.thread },
});
