import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Sheet } from '@/components/Sheet';
import { spacing } from '@/theme';

import { juzToStart } from '../form';
import type { Student } from '../types';
import { JuzPicker } from './JuzPicker';

type Props = {
  student: Student;
  juz: number;
  sending: boolean;
  /** Why it was not saved. */
  problem: string | null;
  /** The juz to start next, or null when all thirty are finished. */
  onFinish: (nextJuz: number | null) => void;
  onNo: () => void;
};

/** After a passed test on the current juz: is it finished, and which one is next? */
export function FinishedJuzSheet({ student, juz, sending, problem, onFinish, onNo }: Props) {
  const { juz: left, likeliest } = juzToStart(student);
  const [asking, setAsking] = useState<'finished' | 'next'>('finished');
  const [next, setNext] = useState(likeliest);
  return (
    <Sheet title={asking === 'finished' ? `Mark Juz ${juz} as finished?` : `Which juz is next for ${student.full_name}?`} onClose={onNo}>
      {asking === 'finished' ? (
        <>
          <AppText>{`${student.full_name} passed the test on Juz ${juz}.`}</AppText>
          <Button label={`Yes, Juz ${juz} is finished`} disabled={sending} onPress={() => (left.length === 0 ? onFinish(null) : setAsking('next'))} />
          <Button kind="plain" label="Not yet" disabled={sending} onPress={onNo} />
        </>
      ) : (
        <>
          <JuzPicker choices={left.map((one) => ({ juz: one }))} chosen={next} onChoose={setNext} />
          <Button label={sending ? 'Saving' : `Juz ${next} is next`} disabled={sending} onPress={() => onFinish(next)} />
        </>
      )}
      {problem !== null && (
        <View style={styles.failed}>
          <AppText accessibilityRole="alert">{problem}</AppText>
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({ failed: { paddingTop: spacing.s } });
