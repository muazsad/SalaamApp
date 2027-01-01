import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { columnWidth, useColumns } from '@/components/Grid';
import { Bead, Strand, useShapeSize } from '@/components/Thread';
import { colors, spacing, touch } from '@/theme';

export type BeadChoice = {
  key: string | number;
  /** A few characters, such as the number of an ayah. */
  label: string;
  /** Small text over the bead, such as the day of the week. */
  above?: string;
  /** Small text under the bead, such as the lines up to this ayah. */
  below?: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
  /** What a screen reader says, such as "Ayah 76, 6 lines". */
  accessibilityLabel: string;
};

type Props = {
  beads: readonly BeadChoice[];
  most?: number;
  /** The narrowest the small text may be, in normal-size text. */
  cell?: number;
  even?: boolean;
  /** Several beads beside each other are one portion, so the thread between them is thick. */
  run?: boolean;
};

/** Things to choose from that follow each other, such as ayahs, days or juz, as beads on a thread. */
export function Beads({ beads, most = 5, cell = 0, even, run = false }: Props) {
  const { fontScale } = useWindowDimensions();
  const size = useShapeSize(touch.target);
  const columns = useColumns(beads.length, { cell: Math.max(cell, (size + spacing.xs) / fontScale), most, even });
  const joined = (n: number) => run && Boolean(beads[n]?.selected && beads[n + 1]?.selected);
  return (
    <View style={styles.thread}>
      {beads.map(({ key, label, above, below, selected, disabled = false, onPress, accessibilityLabel }, n) => {
        const color = disabled ? colors.quiet : selected ? colors.thread : colors.ink;
        return (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            accessibilityState={{ selected, disabled }}
            disabled={disabled}
            onPress={onPress}
            style={({ pressed }) => [styles.cell, { width: columnWidth(columns) }, pressed && styles.pressed]}>
            {above !== undefined && (
              <AppText variant="label" weight={selected ? 'semibold' : 'regular'} color={color} style={styles.text}>
                {above}
              </AppText>
            )}
            <View style={styles.row}>
              <Strand hidden={n === 0} run={joined(n - 1)} />
              <Bead size={touch.target} fill={selected ? colors.thread : undefined} edge={disabled ? colors.faint : colors.thread}>
                <AppText variant="heading" color={selected ? colors.paper : color}>
                  {label}
                </AppText>
              </Bead>
              <Strand hidden={n === beads.length - 1} run={joined(n)} />
            </View>
            {below !== undefined && (
              <AppText variant="small" color={color} style={styles.text}>
                {below}
              </AppText>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  thread: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 },
  cell: { minHeight: touch.target, alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  text: { textAlign: 'center' },
  pressed: { opacity: 0.7 },
});
