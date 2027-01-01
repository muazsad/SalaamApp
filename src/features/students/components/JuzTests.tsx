import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Section } from '@/components/Section';
import { fullDate } from '@/features/children/days';
import { bookedText } from '@/features/children/record';
import { PartMark } from '@/features/recitations/components/PartMark';
import { mistakesText, portionText, RESULT_WORDS } from '@/features/recitations/wording';
import type { Day } from '@/lib/dates';
import { colors, spacing } from '@/theme';

import type { StudentDetails } from '../types';

type Props = Pick<StudentDetails, 'tests' | 'booked'> & { today: Day };

/** Every juz test of a student with the words teachers use, and the booked one. */
export function JuzTests({ tests, booked, today }: Props) {
  return (
    <Section title="Juz tests">
      {booked && <AppText weight="medium" color={colors.thread}>{`Next test: ${bookedText(booked, today)}`}</AppText>}
      {tests.map((test) => {
        const word = RESULT_WORDS[test.result].teachers;
        const when = [fullDate(test.day, today), mistakesText(test.mistakes)].filter(Boolean).join(', ');
        return (
          <View key={test.id} accessible accessibilityLabel={`${portionText(test)}, ${when}. ${word}`} style={styles.test}>
            <View style={styles.row}>
              <AppText weight="medium">{portionText(test)}</AppText>
              <PartMark name={word} result={test.result} />
            </View>
            <AppText variant="label" color={colors.quiet}>
              {when}
            </AppText>
          </View>
        );
      })}
      {tests.length === 0 && <AppText color={colors.quiet}>No juz test has been recorded yet.</AppText>}
    </Section>
  );
}

const styles = StyleSheet.create({
  test: { gap: spacing.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: spacing.s },
});
