import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Bar } from '@/components/Bar';
import { TextLink } from '@/components/TextLink';
import { fullDate } from '@/features/children/days';
import type { Day } from '@/lib/dates';
import { colors, spacing } from '@/theme';

import type { Grade } from '../types';
import { progressText } from '../wording';

type Props = {
  grades: readonly Grade[];
  today: Day;
  /** How many show before "Show all". */
  atFirst?: number;
};

/** Grades under each other, the newest first, each with a bar so that the trend shows. */
export function GradeHistory({ grades, today, atFirst = 6 }: Props) {
  const [all, setAll] = useState(false);
  return (
    <>
      {grades.slice(0, all ? undefined : atFirst).map(({ id, day, grade, ...rest }) => {
        const date = fullDate(day, today);
        const progress = progressText(rest);
        return (
          <View key={id} accessible accessibilityLabel={[date, grade === null ? 'no grade' : `grade ${grade}`, progress].filter(Boolean).join(', ')}>
            <View style={styles.row}>
              <AppText variant="control" style={styles.date}>{date}</AppText>
              {grade !== null && (
                <AppText variant="control" weight="semibold">
                  {grade}
                </AppText>
              )}
            </View>
            {grade !== null && <Bar part={grade / 100} />}
            {progress !== null && (
              <AppText variant="label" color={colors.quiet}>
                {progress}
              </AppText>
            )}
          </View>
        );
      })}
      {!all && grades.length > atFirst && <TextLink label={`Show all ${grades.length}`} onPress={() => setAll(true)} />}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: spacing.s },
  date: { flexShrink: 1 },
});
