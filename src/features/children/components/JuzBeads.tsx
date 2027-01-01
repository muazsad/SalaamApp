import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { columnWidth, useColumns } from '@/components/Grid';
import { Section } from '@/components/Section';
import { Bead, Strand, useShapeSize } from '@/components/Thread';
import type { Day } from '@/lib/dates';
import { colors, spacing, touch } from '@/theme';

import { fullDate } from '../days';
import { useLastHeard } from '../hooks';
import { juzStates, type JuzState } from '../progress';
import type { Progress } from '../types';

type Props = { childId: string; progress: Pick<Progress, 'finished' | 'current_juz'>; today: Day };

/** The 30 juz on a thread, which is thick between finished ones. A tap on one says when it was finished and last heard. */
export function JuzBeads({ childId, progress, today }: Props) {
  const [open, setOpen] = useState<number | null>(null);
  const finished = progress.finished.find(({ juz }) => juz === open);
  const all = juzStates(progress);
  const current = all.find(({ state }) => state === 'current');
  const columns = useColumns(all.length, { cell: 0, least: useShapeSize(touch.target) + spacing.xs });
  const joined = (n: number) => all[n]?.state === 'finished' && all[n + 1]?.state === 'finished';
  return (
    <Section title="Juz">
      <AppText style={styles.middle}>{`${progress.finished.length} of 30 finished.${current ? ` Now in Juz ${current.juz}.` : ''}`}</AppText>
      <View style={styles.thread}>
        {all.map(({ juz, state }, n) => (
          <JuzBead
            key={juz}
            juz={juz}
            state={state}
            open={juz === open}
            before={<Strand hidden={n === 0} run={joined(n - 1)} />}
            after={<Strand hidden={n === all.length - 1} run={joined(n)} />}
            width={columnWidth(columns)}
            onPress={() => setOpen(juz === open ? null : juz)}
          />
        ))}
      </View>
      {finished && <FinishedJuz childId={childId} {...finished} today={today} />}
    </Section>
  );
}

const WORDS: Record<JuzState, string> = { finished: 'finished', current: 'the current one', not_yet: 'not yet' };
const LOOKS = {
  finished: { fill: colors.thread, edge: colors.thread, label: colors.paper },
  current: { fill: undefined, edge: colors.thread, label: colors.thread },
  not_yet: { fill: undefined, edge: colors.faint, label: colors.quiet },
} as const;

type BeadProps = {
  juz: number;
  state: JuzState;
  open: boolean;
  /** The thread on both sides. */
  before: ReactNode;
  after: ReactNode;
  width: ReturnType<typeof columnWidth>;
  onPress: () => void;
};

function JuzBead({ juz, state, open, before, after, width, onPress }: BeadProps) {
  const { fill, edge, label } = LOOKS[state];
  const canOpen = state === 'finished';
  return (
    <Pressable
      accessible
      accessibilityRole={canOpen ? 'button' : 'text'}
      accessibilityLabel={`Juz ${juz}, ${WORDS[state]}`}
      accessibilityState={canOpen ? { expanded: open } : undefined}
      disabled={!canOpen}
      onPress={onPress}
      style={({ pressed }) => [styles.cell, { width }, pressed && styles.pressed]}>
      <View style={styles.row}>
        {before}
        <Bead size={touch.target} fill={fill} edge={open ? colors.ink : edge} thick={open || state === 'current'}>
          <AppText variant="heading" color={label}>
            {juz}
          </AppText>
        </Bead>
        {after}
      </View>
      {state === 'current' && (
        <AppText variant="small" weight="semibold" color={colors.thread}>
          Now
        </AppText>
      )}
    </Pressable>
  );
}

function FinishedJuz({ childId, juz, finished_on, today }: { childId: string; juz: number; finished_on: Day; today: Day }) {
  const heard = useLastHeard(childId, juz);
  return (
    <View accessibilityLiveRegion="polite">
      <AppText variant="name" style={styles.middle}>{`Juz ${juz}`}</AppText>
      {/* At set-up a teacher marks juz that were finished long before, so this is the day it was marked. */}
      <AppText style={styles.middle}>{`Marked as finished on ${fullDate(finished_on, today)}.`}</AppText>
      {heard.data && <AppText style={styles.middle}>{`Last heard on ${fullDate(heard.data, today)}.`}</AppText>}
      {heard.data === null && <AppText style={styles.middle}>Not heard yet.</AppText>}
      {heard.isError && heard.data === undefined && <AppText style={styles.middle}>Could not load when it was last heard. Check the connection.</AppText>}
    </View>
  );
}

const styles = StyleSheet.create({
  middle: { textAlign: 'center' },
  thread: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 },
  cell: { minHeight: touch.target, alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  pressed: { opacity: 0.7 },
});
