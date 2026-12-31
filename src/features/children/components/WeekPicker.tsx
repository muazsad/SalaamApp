import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Grid } from '@/components/Grid';
import { IconButton } from '@/components/IconButton';
import { Tile } from '@/components/Tile';
import { addDays, type Day } from '@/lib/dates';
import { spacing, touch } from '@/theme';

import { dayOfMonth, fullDate, mondayOf, shortDate, shortWeekday, sundayOf } from '../days';

type Props = {
  monday: Day;
  days: readonly Day[];
  chosen: Day | null;
  today: Day;
  onChooseDay: (day: Day) => void;
  onChooseWeek: (monday: Day) => void;
};

/** A week of school days to tap, with an arrow to the week before and the week after. */
export function WeekPicker({ monday, days, chosen, today, onChooseDay, onChooseWeek }: Props) {
  return (
    <View style={styles.box}>
      <WeekArrows monday={monday} today={today} onChoose={onChooseWeek} />
      <Grid cell={touch.target} most={7}>
        {days.map((day) => (
          <Tile
            key={day}
            label={shortWeekday(day)}
            caption={dayOfMonth(day)}
            accessibilityLabel={fullDate(day, today)}
            selected={day === chosen}
            disabled={day > today}
            onPress={() => onChooseDay(day)}
          />
        ))}
      </Grid>
    </View>
  );
}

type ArrowsProps = { monday: Day; today: Day; onChoose: (monday: Day) => void };

/** The dates of a week, between an arrow to the week before and one to the week after. */
export function WeekArrows({ monday, today, onChoose }: ArrowsProps) {
  return (
    <View style={styles.row}>
      <IconButton name="back" label="The week before" onPress={() => onChoose(addDays(monday, -7))} />
      <AppText weight="medium" style={styles.week}>
        {`${shortDate(monday)} to ${shortDate(sundayOf(monday))}`}
      </AppText>
      <IconButton
        name="forward"
        label="The week after"
        disabled={monday >= mondayOf(today)}
        onPress={() => onChoose(addDays(monday, 7))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.s },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  week: { flex: 1, textAlign: 'center' },
});
