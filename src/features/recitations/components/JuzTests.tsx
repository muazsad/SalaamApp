import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Section } from '@/components/Section';
import { fullDate } from '@/features/children/days';
import { bookedText } from '@/features/children/record';
import type { JuzTest, Next } from '@/features/children/types';
import type { Day } from '@/lib/dates';
import { colors } from '@/theme';

import { mistakesText, portionText, RESULT_WORDS } from '../wording';
import { ResultLine } from './ResultLine';

type Props = {
  /** Only teachers get the mistakes. */
  tests: readonly (JuzTest & { mistakes?: number | null })[];
  booked: Next | null;
  today: Day;
  /** Whose words the results are in. */
  words: 'teachers' | 'parents';
};

/** Every juz test of a student, the newest first, and the booked one. */
export function JuzTests({ tests, booked, today, words }: Props) {
  return (
    <Section title="Juz tests">
      {booked && <AppText weight="medium" style={styles.middle}>{`Next test: ${bookedText(booked, today)}`}</AppText>}
      {tests.length > 0 && (
        <View>
          {tests.map((test, n) => {
            const word = RESULT_WORDS[test.result][words];
            const when = [fullDate(test.day, today), words === 'teachers' && mistakesText(test.mistakes ?? null)].filter(Boolean).join(', ');
            return (
              <ResultLine
                key={test.id}
                portion={portionText(test)}
                about={when}
                result={test.result}
                word={word}
                first={n === 0}
                last={n === tests.length - 1}
                accessibilityLabel={`${portionText(test)}, ${when}. ${word}`}
              />
            );
          })}
        </View>
      )}
      {tests.length === 0 && <AppText color={colors.quiet} style={styles.middle}>No juz test has been recorded yet.</AppText>}
    </Section>
  );
}

const styles = StyleSheet.create({ middle: { textAlign: 'center' } });
