import { Children, type PropsWithChildren } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { spacing } from '@/theme';

type Columns = {
  /** The narrowest a cell may be, in normal-size text. Larger text gets fewer columns. */
  cell: number;
  /** The narrowest it may be on the screen, whatever the text size. */
  least?: number;
  most?: number;
  /** For a short set of choices: no column is left with a gap at the end. */
  even?: boolean;
};

/** How many equal columns fit across the screen. */
export function useColumns(count: number, { cell, least = 0, most = 6, even = false }: Columns, gap = 0): number {
  const { width, fontScale } = useWindowDimensions();
  const inside = width - spacing.l * 2 + gap;
  let columns = Math.min(most, Math.max(1, Math.floor(inside / (Math.max(cell * fontScale, least) + gap))));
  while (even && count % columns !== 0) columns -= 1;
  return columns;
}

/** The width of one of them. Rounded down, or the last one goes to the next line when a phone adds them up. */
export const columnWidth = (columns: number) => `${Math.floor(10000 / columns) / 100}%` as const;

/** Tiles in equal columns that fill the width of the screen. */
export function Grid({ children, ...fit }: PropsWithChildren<Columns>) {
  const columns = useColumns(Children.count(children), fit, spacing.s);
  return (
    <View style={styles.grid}>
      {Children.map(children, (child) => (
        <View style={[styles.cell, { width: columnWidth(columns) }]}>{child}</View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', margin: -spacing.xs },
  cell: { padding: spacing.xs },
});
