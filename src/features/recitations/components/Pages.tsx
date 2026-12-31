import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Sheet } from '@/components/Sheet';
import { Stepper } from '@/components/Stepper';
import { useStacked } from '@/components/useStacked';
import { spacing } from '@/theme';

import { MAX_PAGE } from '../form';
import { ALL_JUZ, JuzPicker } from './JuzPicker';

type Props = {
  juz: number | null;
  from: number | null;
  to: number | null;
  /** What an empty last page means here. */
  emptyLast: string;
  onJuz: (juz: number) => void;
  onFrom: (page: number | null) => void;
  onTo: (page: number | null) => void;
};

/** Pages of a juz, as printed in the student's own mushaf. */
export function Pages({ juz, from, to, emptyLast, onJuz, onFrom, onTo }: Props) {
  const stacked = useStacked();
  const [choosing, setChoosing] = useState(false);
  return (
    <View style={styles.box}>
      <Button kind="plain" label={juz === null ? 'Choose a juz' : `Juz ${juz}`} onPress={() => setChoosing(true)} />
      <View style={[styles.pages, !stacked && styles.sideBySide]}>
        <View style={!stacked && styles.half}>
          <Stepper label="First page" value={from} onChange={onFrom} min={1} max={MAX_PAGE} emptyText="Enter" keypad />
        </View>
        <View style={!stacked && styles.half}>
          <Stepper label="Last page" value={to} onChange={onTo} min={from ?? 1} max={MAX_PAGE} emptyText={emptyLast} keypad />
        </View>
      </View>
      {choosing && (
        <Sheet title="Which juz?" onClose={() => setChoosing(false)}>
          <JuzPicker
            choices={ALL_JUZ}
            chosen={juz}
            onChoose={(chosen) => {
              onJuz(chosen);
              setChoosing(false);
            }}
          />
        </Sheet>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.l },
  pages: { gap: spacing.l },
  sideBySide: { flexDirection: 'row', gap: spacing.s }, // more would make the buttons too small on a narrow phone
  half: { flex: 1 },
});
