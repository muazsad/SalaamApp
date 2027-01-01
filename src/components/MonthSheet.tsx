import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/IconButton';
import { monthBefore, monthOf, monthText, nextMonth, weeksOf } from '@/components/month';
import { Sheet } from '@/components/Sheet';
import { dayText, type Day } from '@/lib/dates';
import { colors, corners, spacing, touch } from '@/theme';

type Props = {
  title: string;
  /** What is chosen now. The calendar opens on its month, or on the month of `opensOn`. */
  chosen: Day | null;
  opensOn: Day;
  /** Days before this one cannot be chosen. */
  from?: Day;
  onChoose: (day: Day) => void;
  onClose: () => void;
};

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** A calendar, for a day that may be months away. For the days around today, a DaySheet is quicker. */
export function MonthSheet({ title, chosen, opensOn, from, onChoose, onClose }: Props) {
  const [month, setMonth] = useState(() => monthOf(chosen ?? opensOn));
  return (
    <Sheet title={title} onClose={onClose}>
      <View style={styles.top}>
        <IconButton name="back" label="The month before" disabled={from !== undefined && month <= from} onPress={() => setMonth(monthBefore(month))} />
        <AppText weight="medium" accessibilityLiveRegion="polite" style={styles.month}>
          {monthText(month)}
        </AppText>
        <IconButton name="forward" label="The month after" onPress={() => setMonth(nextMonth(month))} />
      </View>
      <View>
        {/* Each day says its own weekday to a screen reader. */}
        <View style={styles.week} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {WEEKDAYS.map((name) => (
            <AppText key={name} variant="small" color={colors.quiet} numberOfLines={1} style={styles.weekday}>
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
                <DayCell key={day} day={day} chosen={day === chosen} disabled={from !== undefined && day < from} onPress={() => onChoose(day)} />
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
      style={({ pressed }) => [styles.day, styles.real, chosen && styles.chosen, disabled && styles.disabled, pressed && styles.pressed]}>
      <AppText variant="control" weight="medium" color={disabled ? colors.quiet : chosen ? colors.pen : colors.ink}>
        {Number(day.slice(8))}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  month: { flex: 1, textAlign: 'center' },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center' },
  day: { flex: 1, minHeight: touch.target, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'transparent' },
  real: { backgroundColor: colors.card, borderColor: colors.rule, borderRadius: corners.control },
  chosen: { backgroundColor: colors.penTint, borderColor: colors.pen },
  disabled: { backgroundColor: colors.paper },
  pressed: { opacity: 0.7 },
});
