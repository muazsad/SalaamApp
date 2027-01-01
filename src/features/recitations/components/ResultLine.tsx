import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { OnThread } from '@/components/Thread';
import { spacing } from '@/theme';

import type { Result } from '../wording';
import { ResultBead, wordColor } from './PartMark';

type Props = {
  portion: string;
  /** What it was part of, or when it was. */
  about: string;
  result: Result;
  /** The word for the result, which differs for teachers and parents. */
  word: string;
  last: boolean;
  /** All of it, for a screen reader. */
  accessibilityLabel: string;
};

/** Something recited, in a list on a thread: its result on the bead, and what it was beside it. */
export function ResultLine({ portion, about, result, word, last, accessibilityLabel }: Props) {
  return (
    <OnThread bead={<ResultBead result={result} size={32} />} last={last}>
      <View accessible accessibilityLabel={accessibilityLabel}>
        <AppText variant="name">{portion}</AppText>
        <View style={styles.row}>
          <AppText variant="label">{about}</AppText>
          <AppText variant="label" weight="semibold" color={wordColor(result)}>
            {word}
          </AppText>
        </View>
      </View>
    </OnThread>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.s } });
