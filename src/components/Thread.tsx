import type { PropsWithChildren, ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { colors, line, spacing } from '@/theme';

type BeadProps = PropsWithChildren<{
  /** In normal-size text. */
  size: number;
  /** The colour it is filled with. A bead without one is hollow. */
  fill?: string;
  edge?: string;
}>;

/** A bead. With large text it grows by half as much as the text, which still fits in it. */
export function Bead({ size, fill, edge = fill ?? colors.thread, children }: BeadProps) {
  const across = useBeadSize(size);
  return (
    <View
      style={[
        styles.bead,
        { minWidth: across, minHeight: across, borderRadius: across / 2, backgroundColor: fill ?? colors.paper, borderColor: edge },
      ]}>
      {children}
    </View>
  );
}

export function useBeadSize(size: number): number {
  const { fontScale } = useWindowDimensions();
  return Math.round(size * (1 + Math.max(0, fontScale - 1) / 2));
}

/** A piece of thread that fills the room between two beads beside each other. */
export function Strand({ hidden = false, run = false }: { hidden?: boolean; run?: boolean }) {
  return <View style={[styles.strand, run && styles.run, hidden && styles.hidden]} />;
}

type OnThreadProps = PropsWithChildren<{ bead: ReactNode; last: boolean }>;

/** One line of a list that hangs on a thread: its bead, and the thread down to the next one. */
export function OnThread({ bead, last, children }: OnThreadProps) {
  return (
    <View style={styles.hanging}>
      <View style={styles.side}>
        {bead}
        {!last && <View style={styles.down} />}
      </View>
      <View style={[styles.beside, !last && styles.room]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bead: { borderWidth: line.thread, alignItems: 'center', justifyContent: 'center' },
  strand: { flex: 1, height: line.thread, backgroundColor: colors.thread },
  run: { height: line.run },
  hidden: { backgroundColor: 'transparent' },
  hanging: { flexDirection: 'row', gap: spacing.m },
  side: { alignItems: 'center' },
  down: { flexGrow: 1, width: line.thread, backgroundColor: colors.thread },
  beside: { flex: 1 },
  room: { paddingBottom: spacing.m },
});
