import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { ErrorState } from '@/components/ErrorState';
import { Loading } from '@/components/Loading';
import { PartMark } from '@/features/recitations/components/PartMark';
import { portionText, RESULT_WORDS } from '@/features/recitations/wording';
import type { Day } from '@/lib/dates';
import { colors, spacing } from '@/theme';

import { fullDate } from '../days';
import { useProgress } from '../hooks';
import { linesText, weeklyLines } from '../progress';
import { bookedText } from '../record';
import type { Next, Progress } from '../types';
import { JuzSquares } from './JuzSquares';
import { type ChildViewProps, ParentScreen } from './ParentScreen';

/** How far one child has come. */
export function ProgressScreen() {
  return <ParentScreen title="Progress" view={ChildProgress} />;
}

function ChildProgress({ child, today }: ChildViewProps) {
  const progress = useProgress(child.id, today);
  return (
    <>
      {progress.isError && (
        <ErrorState message="Could not load the progress. Check the connection and try again." onRetry={() => void progress.refetch()} />
      )}
      {progress.isPending && <Loading />}
      {progress.data && (
        <>
          <JuzSquares childId={child.id} progress={progress.data} today={today} />
          <JuzTests tests={progress.data.tests} booked={child.left_on === null ? progress.data.booked : null} today={today} />
          <SabaqLines sabaqs={progress.data.sabaqs} today={today} />
        </>
      )}
    </>
  );
}

function JuzTests({ tests, booked, today }: { tests: Progress['tests']; booked: Next | null; today: Day }) {
  return (
    <Card title="Juz tests">
      {booked && <AppText weight="medium" color={colors.pen}>{`Next test: ${bookedText(booked, today)}`}</AppText>}
      {tests.map((test) => {
        const word = RESULT_WORDS[test.result].parents;
        const date = fullDate(test.day, today);
        return (
          <View key={test.id} accessible accessibilityLabel={`${portionText(test)}, ${date}. ${word}`} style={styles.test}>
            <AppText weight="medium">{portionText(test)}</AppText>
            <AppText variant="label" color={colors.quiet}>
              {date}
            </AppText>
            <View style={styles.mark}>
              <PartMark name={word} result={test.result} />
            </View>
          </View>
        );
      })}
      {tests.length === 0 && <AppText color={colors.quiet}>No juz test has been recorded yet.</AppText>}
    </Card>
  );
}

function SabaqLines({ sabaqs, today }: { sabaqs: Progress['sabaqs']; today: Day }) {
  const weeks = weeklyLines(sabaqs, today);
  const most = Math.max(...weeks.map(({ lines }) => lines), 1);
  return (
    <Card title="Sabaq lines each week">
      {weeks.map(({ monday, label, lines }) => (
        <View key={monday} accessible accessibilityLabel={`${label}: ${linesText(lines)}`}>
          <View style={styles.week}>
            <AppText variant="control">{label}</AppText>
            <AppText variant="control" weight="medium">
              {linesText(lines)}
            </AppText>
          </View>
          <View style={styles.track}>
            <View style={[styles.bar, { width: `${(lines / most) * 100}%` }]} />
          </View>
        </View>
      ))}
      <AppText variant="label" color={colors.quiet}>
        Lines to repeat are not counted.
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  test: { gap: spacing.xs },
  mark: { flexDirection: 'row' },
  week: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: spacing.s },
  track: { height: spacing.s, borderRadius: spacing.xs, backgroundColor: colors.paper },
  bar: { height: spacing.s, borderRadius: spacing.xs, backgroundColor: colors.pen },
});
