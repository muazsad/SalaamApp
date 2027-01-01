import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Loading } from '@/components/Loading';
import { useStacked } from '@/components/useStacked';
import { STATUS_WORDS, withArrival } from '@/features/attendance/status';
import { WeekArrows } from '@/features/children/components/WeekPicker';
import { fullDate, mondayOf } from '@/features/children/days';
import { PartMark } from '@/features/recitations/components/PartMark';
import type { Day } from '@/lib/dates';
import { colors, spacing } from '@/theme';

import { type BookDay, bookDays, type BookLine, weekTotal } from '../book';
import { useStaffWeek } from '../hooks';
import type { StaffWeek } from '../types';

type Props = { studentId: string; schoolDays: readonly number[]; today: Day };

/** The lessons a week at a time, like a page of the record book. */
export function History({ studentId, schoolDays, today }: Props) {
  const [monday, setMonday] = useState(() => mondayOf(today));
  const week = useStaffWeek(studentId, monday);
  return (
    <View style={styles.section}>
      <AppText variant="heading" weight="semibold" accessibilityRole="header">
        History
      </AppText>
      <WeekArrows monday={monday} today={today} onChoose={setMonday} />
      {week.isError && <ErrorState message="Could not load this week. Check the connection and try again." onRetry={() => void week.refetch()} />}
      {week.isPending && <Loading />}
      {week.data && <BookPage week={week.data} days={bookDays(monday, schoolDays, week.data, today)} today={today} />}
    </View>
  );
}

function BookPage({ week, days, today }: { week: StaffWeek; days: BookDay[]; today: Day }) {
  if (days.length === 0) return <EmptyState title="There is no school day in this week yet." />;
  const total = weekTotal(week);
  return (
    <Card>
      <View accessible accessibilityLabel={`Sabaq this week: ${total.text}`}>
        <AppText weight="semibold">{`Sabaq this week: ${total.text}`}</AppText>
        {total.leftOut && (
          <AppText variant="label" color={colors.quiet}>
            Lines marked Fail are not counted.
          </AppText>
        )}
      </View>
      {days.map((day) => (
        <DayRow key={day.day} {...day} today={today} />
      ))}
    </Card>
  );
}

function DayRow({ day, mark, lines, today }: BookDay & { today: Day }) {
  const status = mark?.status ?? null;
  return (
    <View style={styles.day}>
      <View style={styles.dayTop}>
        <AppText variant="control" weight="semibold">
          {fullDate(day, today)}
        </AppText>
        {mark !== null && (
          <AppText variant="control" color={status === 'present' ? colors.quiet : colors.ink} weight={status === 'present' ? 'regular' : 'semibold'}>
            {withArrival(STATUS_WORDS[mark.status], mark.arrived_at)}
          </AppText>
        )}
      </View>
      {lines.map((line) => (
        <Recited key={line.id} line={line} />
      ))}
      {lines.length === 0 && status !== 'absent' && status !== 'excused' && (
        <AppText variant="control" color={colors.quiet}>
          Nothing was recorded.
        </AppText>
      )}
    </View>
  );
}

/** One part of a lesson on one line, as in the book. With large text its columns go under each other. */
function Recited({ line: { name, portion, counts, result, word, note } }: { line: BookLine }) {
  const stacked = useStacked();
  return (
    <View accessible accessibilityLabel={[`${name}: ${portion}`, counts, word, note].filter(Boolean).join('. ')}>
      <View style={stacked ? styles.stacked : styles.columns}>
        <AppText variant="label" weight="medium" color={colors.quiet} style={!stacked && styles.name}>
          {name}
        </AppText>
        <View style={!stacked && styles.portion}>
          <AppText variant="control" weight="medium" color={colors.pen}>
            {portion}
          </AppText>
          {counts !== null && (
            <AppText variant="label" color={colors.quiet}>
              {counts}
            </AppText>
          )}
        </View>
        <PartMark name={word} result={result} />
      </View>
      {note !== null && <AppText variant="label">{note}</AppText>}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.s },
  day: { gap: spacing.s, borderTopWidth: 1, borderColor: colors.rule, paddingTop: spacing.m },
  dayTop: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: spacing.s },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.s },
  stacked: { alignItems: 'flex-start', gap: spacing.xs },
  name: { width: 76 }, // room for "Sabaq para"
  portion: { flex: 1 },
});
