import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Bar } from '@/components/Bar';
import { Section } from '@/components/Section';
import { ErrorState } from '@/components/ErrorState';
import { Loading } from '@/components/Loading';
import { JuzTests } from '@/features/recitations/components/JuzTests';
import type { Day } from '@/lib/dates';
import { colors, spacing } from '@/theme';

import { useProgress } from '../hooks';
import { linesText, weeklyLines } from '../progress';
import type { Progress } from '../types';
import { JuzBeads } from './JuzBeads';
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
          <JuzBeads childId={child.id} progress={progress.data} today={today} />
          <JuzTests words="parents" tests={progress.data.tests} booked={child.left_on === null ? progress.data.booked : null} today={today} />
          <SabaqLines sabaqs={progress.data.sabaqs} today={today} />
        </>
      )}
    </>
  );
}

function SabaqLines({ sabaqs, today }: { sabaqs: Progress['sabaqs']; today: Day }) {
  const weeks = weeklyLines(sabaqs, today);
  const most = Math.max(...weeks.map(({ lines }) => lines), 1);
  return (
    <Section title="Sabaq lines each week">
      {weeks.map(({ monday, label, lines }) => (
        <View key={monday} accessible accessibilityLabel={`${label}: ${linesText(lines)}`}>
          <View style={styles.row}>
            <AppText variant="control" style={styles.week}>{label}</AppText>
            <AppText variant="control" weight="medium">
              {linesText(lines)}
            </AppText>
          </View>
          <Bar part={lines / most} />
        </View>
      ))}
      <AppText variant="label" color={colors.quiet} style={styles.middle}>
        Lines to repeat are not counted.
      </AppText>
    </Section>
  );
}

const styles = StyleSheet.create({
  middle: { textAlign: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: spacing.s },
  week: { flexShrink: 1 },
});
