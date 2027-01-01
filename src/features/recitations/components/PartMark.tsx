import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { Bead, useShapeSize } from '@/components/Thread';
import { colors, spacing } from '@/theme';

import type { Result } from '../wording';

const LOOKS = {
  good: { icon: 'tick', fill: colors.good, sign: colors.paper, word: colors.good },
  mistakes: { icon: 'exclamation', fill: colors.mistakes, sign: colors.ink, word: colors.mistakesInk },
  fail: { icon: 'repeat', fill: colors.fail, sign: colors.paper, word: colors.fail },
} as const;

/** The colour for the word of a result, on white. */
export const wordColor = (result: Result): string => LOOKS[result].word;

type BeadProps = {
  /** Null when nothing is recorded, and 'none' for a dhor without a finished juz. */
  result: Result | null | 'none';
  size?: number;
};

/** A bead with the sign of a result, a hollow one, or a dash. What stands next to it says the word. */
export function ResultBead({ result, size = 24 }: BeadProps) {
  const room = useShapeSize(size);
  if (result === null) return <Bead size={size} />;
  if (result === 'none') {
    return (
      <View style={[styles.none, { minWidth: room }]}>
        <Icon name="minus" color={colors.quiet} size={14} />
      </View>
    );
  }
  const { icon, fill, sign } = LOOKS[result];
  return (
    <Bead size={size} fill={fill}>
      <Icon name={icon} color={sign} size={size * 0.62} thickness={3.2} />
    </Bead>
  );
}

type Props = BeadProps & { name: string };

/** Shows how far a part of the lesson is. The row it sits in says it out loud. */
export function PartMark({ name, result }: Props) {
  return (
    <View style={styles.mark}>
      <ResultBead result={result} />
      <AppText variant="label" style={styles.name}>
        {name}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  name: { flexShrink: 1 },
  none: { alignItems: 'center' },
});
