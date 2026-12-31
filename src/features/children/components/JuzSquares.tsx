import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Grid } from '@/components/Grid';
import { Icon } from '@/components/Icon';
import type { Day } from '@/lib/dates';
import { colors, corners, spacing, touch } from '@/theme';

import { fullDate } from '../days';
import { useLastHeard } from '../hooks';
import { juzStates, type JuzState } from '../progress';
import type { Progress } from '../types';

type Props = { childId: string; progress: Pick<Progress, 'finished' | 'current_juz'>; today: Day };

/** The 30 juz. A tap on a finished one says when it was finished and last heard. */
export function JuzSquares({ childId, progress, today }: Props) {
  const { fontScale } = useWindowDimensions();
  const [open, setOpen] = useState<number | null>(null);
  const finished = progress.finished.find(({ juz }) => juz === open);
  const current = juzStates(progress).find(({ state }) => state === 'current');
  return (
    <View style={styles.section}>
      <AppText variant="heading" weight="semibold" accessibilityRole="header">
        Juz
      </AppText>
      <AppText color={colors.quiet}>
        {`${progress.finished.length} of 30 finished.${current ? ` Now in Juz ${current.juz}.` : ''}`}
      </AppText>
      {/* Two digits fit in less than a fingertip, so large text does not need wider squares. */}
      <Grid cell={Math.max(touch.target / fontScale, 30)}>
        {juzStates(progress).map(({ juz, state }) => (
          <Square key={juz} juz={juz} state={state} open={juz === open} onPress={() => setOpen(juz === open ? null : juz)} />
        ))}
      </Grid>
      {finished && <FinishedJuz childId={childId} {...finished} today={today} />}
    </View>
  );
}

const WORDS: Record<JuzState, string> = { finished: 'finished', current: 'the current one', not_yet: 'not yet' };

type SquareProps = { juz: number; state: JuzState; open: boolean; onPress: () => void };

function Square({ juz, state, open, onPress }: SquareProps) {
  const color = state === 'not_yet' ? colors.quiet : colors.pen;
  const canOpen = state === 'finished';
  return (
    <Pressable
      accessible
      accessibilityRole={canOpen ? 'button' : 'text'}
      accessibilityLabel={`Juz ${juz}, ${WORDS[state]}`}
      accessibilityState={canOpen ? { expanded: open } : undefined}
      disabled={!canOpen}
      onPress={onPress}
      style={({ pressed }) => [styles.square, styles[state], open && styles.open, pressed && styles.pressed]}>
      <AppText variant="control" weight="semibold" color={color}>
        {juz}
      </AppText>
      {state === 'finished' && <Icon name="tick" color={color} size={12} />}
      {state === 'current' && (
        <AppText variant="small" weight="medium" color={color}>
          Now
        </AppText>
      )}
    </Pressable>
  );
}

function FinishedJuz({ childId, juz, finished_on, today }: { childId: string; juz: number; finished_on: Day; today: Day }) {
  const heard = useLastHeard(childId, juz);
  return (
    <View accessibilityLiveRegion="polite" style={styles.about}>
      <AppText weight="medium">{`Juz ${juz}`}</AppText>
      {/* At set-up a teacher marks juz that were finished long before, so this is the day it was marked. */}
      <AppText>{`Marked as finished on ${fullDate(finished_on, today)}.`}</AppText>
      {heard.data && <AppText>{`Last heard on ${fullDate(heard.data, today)}.`}</AppText>}
      {heard.data === null && <AppText>No dhor of it has been recorded yet.</AppText>}
      {heard.isError && heard.data === undefined && <AppText>Could not load when it was last heard. Check the connection.</AppText>}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.s },
  square: {
    flexGrow: 1, // as high as the others in its row
    minHeight: touch.target,
    borderRadius: corners.control,
    borderWidth: 1,
    borderColor: colors.edge,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finished: { backgroundColor: colors.penTint, borderColor: colors.penTint },
  current: { borderColor: colors.pen, borderWidth: 2 },
  not_yet: {},
  open: { borderColor: colors.pen },
  about: {
    padding: spacing.m,
    borderRadius: corners.card,
    borderWidth: 1,
    borderColor: colors.rule,
    backgroundColor: colors.card,
  },
  pressed: { opacity: 0.7 },
});
