import type { PropsWithChildren, ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { colors, line, spacing } from '@/theme';

type BeadProps = PropsWithChildren<{
  /** In normal-size text. */
  size: number;
  /** The colour it is filled with. A bead without one is hollow. */
  fill?: string;
  edge?: string;
  /** A thick edge. */
  thick?: boolean;
}>;

/** A bead. What is in it still fits with large text, which grows by fewer times when it is large to start with. */
export function Bead({ size, fill, edge = fill ?? colors.thread, thick = false, children }: BeadProps) {
  const across = useShapeSize(size);
  return (
    <View
      style={[
        styles.bead,
        thick && styles.thick,
        { minWidth: across, minHeight: across, borderRadius: across / 2, backgroundColor: fill ?? colors.paper, borderColor: edge },
      ]}>
      {children}
    </View>
  );
}

/** With large text a bead or an icon grows too, but by less, which leaves room for the words next to it. */
export function useShapeSize(size: number): number {
  const { fontScale } = useWindowDimensions();
  return Math.round(size * (1 + Math.max(0, fontScale - 1) * 0.4));
}

/** A piece of thread that fills the room between two beads beside each other. */
export function Strand({ hidden = false, run = false }: { hidden?: boolean; run?: boolean }) {
  return <View style={[styles.strand, run && styles.run, hidden && styles.hidden]} />;
}

type OnThreadProps = PropsWithChildren<{ bead: ReactNode; first: boolean; last: boolean }>;

/** One line of a list that hangs on a thread: its bead, and the thread down to the next one. */
export function OnThread({ bead, first, last, children }: OnThreadProps) {
  const room = useShapeSize(32);
  return (
    <View style={styles.hanging}>
      <View style={[styles.side, { minWidth: room }]}>
        <View style={[styles.side, { minHeight: room }]}>
          <View style={[styles.down, first && styles.hidden]} />
          {bead}
          <View style={[styles.down, last && styles.hidden]} />
        </View>
        {!last && <View style={styles.down} />}
      </View>
      <View style={[styles.beside, !last && styles.room]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bead: { borderWidth: line.thread, alignItems: 'center', justifyContent: 'center' },
  thick: { borderWidth: line.thread * 2 },
  strand: { flex: 1, height: line.thread, backgroundColor: colors.thread },
  run: { height: line.run },
  hidden: { backgroundColor: 'transparent' },
  hanging: { flexDirection: 'row', gap: spacing.m },
  side: { alignItems: 'center' },
  down: { flexGrow: 1, width: line.thread, backgroundColor: colors.thread },
  beside: { flex: 1 },
  room: { paddingBottom: spacing.m },
});
