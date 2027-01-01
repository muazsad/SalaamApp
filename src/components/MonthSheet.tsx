import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/IconButton';
import { monthBefore, monthOf, monthText, nextMonth, weeksOf } from '@/components/month';
import { Sheet } from '@/components/Sheet';
import { dayText, type Day } from '@/lib/dates';
import { colors, spacing, touch } from '@/theme';

type Props = {
  title: string;
  /** What is chosen now. The calendar opens on its month, or on the month of `opensOn`. */
  chosen: Day | null;
  opensOn: Day;
  /** Days before this one cannot be chosen. */
  from?: Day;
  /** Nor days after this one. */
  until?: Day;
  onChoose: (day: Day) => void;
  onClose: () => void;
};

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Seven columns leave no room for the largest text, and a number on two lines cannot be read. So it shrinks to fit. */
const FITS = { numberOfLines: 1, adjustsFontSizeToFit: true } as const;

/** A calendar, for a day that may be months away. For the days around today, a DaySheet is quicker. */
export function MonthSheet({ title, chosen, opensOn, from, until, onChoose, onClose }: Props) {
  const [month, setMonth] = useState(() => monthOf(chosen ?? opensOn));
  const narrow = (useWindowDimensions().width - 2 * spacing.l) / WEEKDAYS.length < touch.target;
  return (
    <Sheet title={title} onClose={onClose}>
      <View style={styles.top}>
        <IconButton name="back" label="The month before" disabled={from !== undefined && month <= from} onPress={() => setMonth(monthBefore(month))} />
        <AppText variant="heading" accessibilityLiveRegion="polite" style={styles.month}>
          {monthText(month)}
        </AppText>
        <IconButton name="forward" label="The month after" disabled={until !== undefined && nextMonth(month) > until} onPress={() => setMonth(nextMonth(month))} />
      </View>
      <View style={narrow && styles.toTheEdges}>
        {/* Each day says its own weekday to a screen reader. */}
        <View style={styles.week} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {WEEKDAYS.map((name) => (
            <AppText key={name} variant="small" color={colors.quiet} {...FITS} style={styles.weekday}>
              {name}
            </AppText>
          ))}
        </View>
        {weeksOf(month).map((week, n) => (
          <View key={n} style={styles.week}>
            {week.map((day, weekday) =>
              day === null ? (
                <View key={weekday} style={styles.day} />
              ) : (
                <DayCell key={day} day={day} chosen={day === chosen} disabled={(from !== undefined && day < from) || (until !== undefined && day > until)} onPress={() => onChoose(day)} />
              ),
            )}
          </View>
        ))}
      </View>
    </Sheet>
  );
}

type CellProps = { day: Day; chosen: boolean; disabled: boolean; onPress: () => void };

function DayCell({ day, chosen, disabled, onPress }: CellProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${dayText(day)} ${day.slice(0, 4)}`}
      accessibilityState={{ selected: chosen, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.day, chosen && styles.chosen, pressed && styles.pressed]}>
      <AppText variant="control" {...FITS} style={styles.number} weight={disabled ? 'regular' : 'semibold'} color={chosen ? colors.paper : disabled ? colors.quiet : colors.thread}>
        {Number(day.slice(8))}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  month: { flex: 1, textAlign: 'center' },
  toTheEdges: { marginHorizontal: -spacing.l }, // a seventh of a small phone is hardly enough for a finger
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center' },
  number: { alignSelf: 'stretch', textAlign: 'center' },
  day: { flex: 1, minHeight: touch.target, alignItems: 'center', justifyContent: 'center', borderRadius: touch.target / 2 },
  chosen: { backgroundColor: colors.thread },
  pressed: { opacity: 0.7 },
});
