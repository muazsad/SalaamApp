import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { colors, corners, spacing } from '@/theme';

import type { Result } from '../wording';

const LOOKS = {
  good: { icon: 'tick', color: colors.good, tint: colors.goodTint },
  mistakes: { icon: 'exclamation', color: colors.mistakesInk, tint: colors.mistakesTint },
  fail: { icon: 'repeat', color: colors.fail, tint: colors.failTint },
} as const;

type Props = {
  name: string;
  /** Null when nothing is recorded, and 'none' for a dhor without a finished juz. */
  result: Result | null | 'none';
};

/** Shows how far a part of the lesson is. The row it sits in says it out loud. */
export function PartMark({ name, result }: Props) {
  const look = result === null || result === 'none' ? null : LOOKS[result];
  const color = look?.color ?? colors.quiet;
  return (
    <View style={[styles.mark, look && { backgroundColor: look.tint, borderColor: look.color }, result === 'none' && styles.none]}>
      {look && <Icon name={look.icon} color={color} size={16} />}
      {result === 'none' && <Icon name="minus" color={color} size={16} />}
      <AppText variant="label" weight="medium" color={color} style={styles.name}>
        {name}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  mark: {
    maxWidth: '100%', // so that long words wrap at the largest text sizes
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.s,
    paddingVertical: spacing.xs,
    borderRadius: corners.round,
    borderWidth: 1,
    borderColor: colors.thread,
    backgroundColor: colors.paper,
  },
  name: { flexShrink: 1 },
  none: { borderColor: 'transparent', backgroundColor: 'transparent' },
});
