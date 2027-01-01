import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Section } from '@/components/Section';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Loading } from '@/components/Loading';
import { OnThread } from '@/components/Thread';
import { STATUS_WORDS, withArrival } from '@/features/attendance/status';
import { WeekArrows } from '@/features/children/components/WeekPicker';
import { fullDate, mondayOf } from '@/features/children/days';
import { ResultBead, wordColor } from '@/features/recitations/components/PartMark';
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
    <Section title="History">
      <WeekArrows monday={monday} today={today} onChoose={setMonday} />
      {week.isError && <ErrorState message="Could not load this week. Check the connection and try again." onRetry={() => void week.refetch()} />}
      {week.isPending && <Loading />}
      {week.data && <BookPage week={week.data} days={bookDays(monday, schoolDays, week.data, today)} today={today} />}
    </Section>
  );
}

function BookPage({ week, days, today }: { week: StaffWeek; days: BookDay[]; today: Day }) {
  if (days.length === 0) return <EmptyState title="There is no school day in this week yet." />;
  const total = weekTotal(week);
  return (
    <>
      <View accessible accessibilityLabel={`Sabaq this week: ${total.text}`}>
        <AppText weight="semibold" style={styles.middle}>{`Sabaq this week: ${total.text}`}</AppText>
        {total.leftOut && (
          <AppText variant="label" color={colors.quiet} style={styles.middle}>
            Lines marked Fail are not counted.
          </AppText>
        )}
      </View>
      {days.map((day) => (
        <DayRow key={day.day} {...day} today={today} />
      ))}
    </>
  );
}

function DayRow({ day, mark, lines, today }: BookDay & { today: Day }) {
  const status = mark?.status ?? null;
  return (
    <View style={styles.day}>
      <View style={styles.top}>
        <AppText variant="name" style={styles.shrink}>
          {fullDate(day, today)}
        </AppText>
        {mark !== null && (
          <AppText variant="control" color={status === 'present' ? colors.quiet : colors.ink} weight={status === 'present' ? 'regular' : 'semibold'} style={styles.shrink}>
            {withArrival(STATUS_WORDS[mark.status], mark.arrived_at)}
          </AppText>
        )}
      </View>
      {lines.length > 0 && (
        <View>
          {lines.map((line, n) => (
            <Recited key={line.id} line={line} first={n === 0} last={n === lines.length - 1} />
          ))}
        </View>
      )}
      {lines.length === 0 && status !== 'absent' && status !== 'excused' && (
        <AppText variant="control" color={colors.quiet}>
          Nothing was recorded.
        </AppText>
      )}
    </View>
  );
}

/** One part of a lesson, as in the book: the name, the portion, the counts, the result and the note. */
function Recited({ line: { name, portion, counts, result, word, note }, first, last }: { line: BookLine; first: boolean; last: boolean }) {
  return (
    <OnThread bead={<ResultBead result={result} />} first={first} last={last}>
      <View accessible accessibilityLabel={[`${name}: ${portion}`, counts, word, note].filter(Boolean).join('. ')} style={styles.line}>
        <View style={styles.top}>
          <AppText weight="medium" style={styles.shrink}>{portion}</AppText>
          <AppText variant="label" weight="semibold" color={wordColor(result)}>
            {word}
          </AppText>
        </View>
        <AppText variant="label" color={colors.quiet}>
          {[name, counts].filter(Boolean).join(', ')}
        </AppText>
        {note !== null && <AppText variant="label">{note}</AppText>}
      </View>
    </OnThread>
  );
}

const styles = StyleSheet.create({
  middle: { textAlign: 'center' },
  day: { gap: spacing.s, paddingTop: spacing.s },
  shrink: { flexShrink: 1 },
  line: { paddingTop: spacing.xs }, // level with the bead
  top: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: spacing.s },
});
