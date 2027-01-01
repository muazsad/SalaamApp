import { useEffect, useEffectEvent, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Section } from '@/components/Section';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Loading } from '@/components/Loading';
import { ChildsReports } from '@/features/absences/components/ChildsReports';
import { AllAnnouncements, NewAnnouncement } from '@/features/announcements/components/Announcements';
import { withArrival } from '@/features/attendance/status';
import type { OpenedDay } from '@/features/messages/rules';
import { PartMark } from '@/features/recitations/components/PartMark';
import type { Day } from '@/lib/dates';
import { colors, spacing } from '@/theme';

import { dayToOpen, daysToTap, fullDate, mondayOf } from '../days';
import { useNext, useWeek } from '../hooks';
import { ATTENDANCE_WORDS, nextLines, recordLines, teacherNotes } from '../record';
import type { Child, Lesson, Week } from '../types';
import { useChosenChild } from './ChosenChild';
import { type ChildViewProps, ParentScreen } from './ParentScreen';
import { WeekPicker } from './WeekPicker';

const LOAD_FAILED = 'Could not load the record. Check the connection and try again.';

/** The parent home: what one child recited on one day. A message opens it on its own child and day. */
export function DailyRecordScreen({ opened, message }: { opened: OpenedDay | null; message?: string }) {
  const [, choose] = useChosenChild();
  const open = useEffectEvent(() => opened && choose(opened.child, opened.day));
  // The message is there because two of them can be about the same child and day.
  useEffect(() => void open(), [opened?.child, opened?.day, message]);
  return <ParentScreen title="Daily record" view={DailyRecord} top={NewAnnouncement} />;
}

function DailyRecord({ child, schoolDays, today, openOn }: ChildViewProps) {
  // Null follows the latest day, also when a new one is recorded. A week without a day opens on its
  // own latest one.
  const [picked, setPicked] = useState<{ monday: Day; day: Day | null } | null>(openOn === null ? null : { monday: mondayOf(openOn), day: openOn });
  const monday = picked?.monday ?? mondayOf(child.latest ?? today);
  const week = useWeek(child.id, monday);
  const days = daysToTap(monday, schoolDays, week.data);
  const day = picked?.day ?? (week.data ? dayToOpen(days, week.data, today) : null);
  const isLatest = child.latest === null ? picked === null : day === child.latest;

  return (
    <>
      <WeekPicker
        monday={monday}
        days={days}
        chosen={day}
        today={today}
        onChooseDay={(chosen) => setPicked({ monday, day: chosen })}
        onChooseWeek={(chosen) => setPicked({ monday: chosen, day: null })}
      />
      {week.isError && <ErrorState message={LOAD_FAILED} onRetry={() => void week.refetch()} />}
      {week.isPending && <Loading />}
      {week.data && day !== null && <DayRecord week={week.data} day={day} today={today} />}
      {week.data && day === null && <EmptyState title="There is no school day in this week yet." />}
      {week.data && isLatest && <WhatIsNext child={child} today={today} />}
      {child.left_on === null && <ChildsReports child={child} today={today} />}
      {week.data && !isLatest && <Button kind="plain" label="Back to the latest day" onPress={() => setPicked(null)} />}
      <AllAnnouncements today={today} />
    </>
  );
}

function DayRecord({ week, day, today }: { week: Week; day: Day; today: Day }) {
  const lessons = week.lessons.filter((lesson) => lesson.day === day);
  const mark = week.attendance.find((one) => one.day === day);
  return (
    <>
      <View>
        <AppText variant="heading" accessibilityRole="header">
          {fullDate(day, today)}
        </AppText>
        {mark && <AppText color={colors.quiet}>{withArrival(ATTENDANCE_WORDS[mark.status], mark.arrived_at)}</AppText>}
      </View>
      {lessons.length === 0 ? <EmptyState title="Nothing was recorded on this day." /> : <Recited lessons={lessons} />}
    </>
  );
}

function Recited({ lessons }: { lessons: Lesson[] }) {
  return (
    <>
      <Section title="Recited">
        {recordLines(lessons).map(({ id, name, portion, result, word }) => (
          <View key={id} accessible accessibilityLabel={`${name}: ${portion}. ${word}`} style={styles.line}>
            <View style={styles.top}>
              <AppText variant="label" weight="medium" color={colors.quiet}>
                {name}
              </AppText>
              <PartMark name={word} result={result} />
            </View>
            <AppText weight="medium">{portion}</AppText>
          </View>
        ))}
      </Section>
      {teacherNotes(lessons).map(({ teacher, notes }) => (
        <Section key={teacher} title={teacher}>
          {notes.map(({ id, about, text }) => (
            <View key={id}>
              <AppText variant="label" weight="medium" color={colors.quiet}>
                {about}
              </AppText>
              <AppText>{text}</AppText>
            </View>
          ))}
        </Section>
      ))}
    </>
  );
}

function WhatIsNext({ child, today }: { child: Child; today: Day }) {
  const stillHere = child.left_on === null;
  const next = useNext(child.id, stillHere);
  if (!stillHere) return null;
  if (next.data === undefined) {
    return next.isError ? (
      <ErrorState message="Could not load what is next. Check the connection and try again." onRetry={() => void next.refetch()} />
    ) : (
      <Loading />
    );
  }
  if (next.data.length === 0) return null;
  return (
    <Section title="What is next">
      {nextLines(next.data, today).map(({ name, portion }) => (
        <View key={name} accessible accessibilityLabel={`${name}: ${portion}`}>
          <AppText variant="label" weight="medium" color={colors.quiet}>
            {name}
          </AppText>
          <AppText>{portion}</AppText>
        </View>
      ))}
    </Section>
  );
}

const styles = StyleSheet.create({
  line: { gap: spacing.xs },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs },
});
