import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Beads } from '@/components/Beads';
import { Grid } from '@/components/Grid';
import { Tile } from '@/components/Tile';
import { colors, spacing } from '@/theme';

import { ALL_QUARTERS, sinceText, toggleQuarter, type JuzChoice } from '../form';
import { portionText } from '../wording';
import { JuzPicker } from './JuzPicker';

const SHORTCUTS = [
  { label: 'Full juz', quarters: ALL_QUARTERS },
  { label: 'First half', quarters: [1, 2] },
  { label: 'Second half', quarters: [3, 4] },
];
const ORDINALS = ['1st', '2nd', '3rd', '4th'];

type Portion = { juz: number | null; quarters: number[] };
type Props = Portion & { choices: readonly JuzChoice[]; onChange: (portion: Portion) => void };

/** Which juz, and how much of it. Used for dhor and for juz tests. */
export function Quarters({ juz, quarters, choices, onChange }: Props) {
  // A juz with nothing chosen yet starts as the full juz, which the quarters then change.
  const chooseJuz = (chosen: number) => onChange({ juz: chosen, quarters: quarters.length > 0 ? quarters : ALL_QUARTERS });
  return (
    <View style={styles.box}>
      <AppText variant="portion" color={juz !== null && quarters.length > 0 ? colors.thread : colors.quiet} style={styles.middle}>
        {juz === null ? 'Choose a juz' : quarters.length === 0 ? `Juz ${juz}: choose how much` : portionText({ kind: 'dhor', juz, quarters })}
      </AppText>
      {juz !== null && (
        <>
          <Beads
            run
            even
            most={4}
            cell={48}
            beads={ALL_QUARTERS.map((quarter) => ({
              key: quarter,
              label: ORDINALS[quarter - 1],
              below: 'quarter',
              accessibilityLabel: `${ORDINALS[quarter - 1]} quarter`,
              selected: quarters.includes(quarter),
              onPress: () => onChange({ juz, quarters: toggleQuarter(quarters, quarter) }),
            }))}
          />
          <Grid cell={96} most={3} even>
            {SHORTCUTS.map(({ label, quarters: these }) => (
              <Tile
                key={label}
                label={label}
                accessibilityLabel={label}
                selected={these.join() === quarters.join()}
                onPress={() => onChange({ juz, quarters: these })}
              />
            ))}
          </Grid>
        </>
      )}
      <AppText variant="label" color={colors.quiet} style={styles.middle}>
        Juz, and days since last heard
      </AppText>
      <JuzPicker choices={choices.map((choice) => ({ juz: choice.juz, caption: sinceText(choice) }))} chosen={juz} onChoose={chooseJuz} />
    </View>
  );
}

const styles = StyleSheet.create({ box: { gap: spacing.m, paddingTop: spacing.s }, middle: { textAlign: 'center' } });
