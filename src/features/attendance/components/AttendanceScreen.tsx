import type { Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BackButton, useGoBack } from '@/components/BackButton';
import { Button } from '@/components/Button';
import { DayButton } from '@/components/DayButton';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Header } from '@/components/Header';
import { useLeaveGuard } from '@/components/LeaveGuard';
import { Loading } from '@/components/Loading';
import { Screen } from '@/components/Screen';
import { TextLink } from '@/components/TextLink';
import { DaySheet } from '@/features/recitations/components/DaySheet';
import { WithSchool } from '@/features/students/components/WithSchool';
import { usePullToRefresh } from '@/features/students/hooks';
import type { SchoolClass } from '@/features/students/types';
import type { Tried } from '@/lib/changes';
import type { Day } from '@/lib/dates';
import { schoolTime } from '@/lib/times';
import { colors, corners, spacing, touch } from '@/theme';

import { useRoll, useSaveAttendance } from '../hooks';
import { ArrivalSheet } from './ArrivalSheet';
import { arrivalText, type AttendanceStatus, attendanceToSave, byComing, hereText, howToMark, isMarked, type Mark, markAfter, type Marks, marksIn, type RollRow, shownMark, STATUS_WORDS } from '../status';

type Props = {
  classId: string;
  /** The day it opens on, when that is not today. */
  day: Day | null;
  /** The list it was opened from. */
  list: Href;
};

/** Who is here. Everyone starts as Present, and one Save sends the whole class. */
export function AttendanceScreen({ classId, ...props }: Props) {
  return (
    <WithSchool title="Attendance" before={<BackButton to={props.list} />}>
      {({ school, today }) => <OneClass schoolClass={school.classes.find(({ id }) => id === classId)} today={today} timeZone={school.time_zone} {...props} />}
    </WithSchool>
  );
}

type RollProps = Omit<Props, 'classId'> & { schoolClass: SchoolClass; today: Day; timeZone: string };

function OneClass({ schoolClass, ...props }: Omit<RollProps, 'schoolClass'> & { schoolClass: SchoolClass | undefined }) {
  if (schoolClass) return <Roll schoolClass={schoolClass} {...props} />;
  return (
    <Screen>
      <Header title="Attendance" before={<BackButton to={props.list} />} />
      <EmptyState title="This is not one of your classes." />
    </Screen>
  );
}

function Roll({ schoolClass, today, timeZone, day: openedOn, list }: RollProps) {
  const goBack = useGoBack(list);
  const [chosenDay, setChosenDay] = useState(openedOn); // null follows today, also past midnight
  const day = chosenDay ?? today;
  const [marked, setMarked] = useState<{ day: Day; marks: Marks; tried: Tried<Marks> }>({ day, marks: {}, tried: [] });
  const { marks, tried } = marked.day === day ? marked : { marks: {}, tried: [] }; // what was tapped for one day never counts for another
  const [choosingDay, setChoosingDay] = useState(false);
  const [timing, setTiming] = useState<RollRow | null>(null); // whose arrival is being corrected
  const roll = useRoll(schoolClass.id, day);
  const save = useSaveAttendance(day);
  const { refreshing, refresh } = usePullToRefresh();

  const students = roll.data ?? [];
  const edited = isMarked(students, marks, tried);
  const forget = () => setMarked({ day, marks: {}, tried: [] });
  const guard = useLeaveGuard({ edited, saving: save.isPending, message: 'The attendance you marked will be lost.', onLeave: forget });

  const toSave = attendanceToSave(students, marks, tried);
  const isSaved = toSave.assumedPresent.length + toSave.assumedAway.length + toSave.marked.length === 0;
  const notSaved = save.isError && !isSaved; // the list loads again after a failed try, which may show that it arrived
  const send = () => {
    setMarked({ day, marks, tried: [...tried, marksIn(toSave)] });
    save.mutate(toSave, {
      onSuccess: () => {
        setMarked({ day, marks, tried: [] });
        if (day !== today) return; // an earlier day stays open, to go on to the next one
        guard.stop();
        goBack();
      },
    });
  };

  // A student who was tapped here keeps their place until it is saved.
  const { expected, others } = byComing(students, ({ status }) => status !== null);
  const mark = (student: RollRow, as: Mark | null) => {
    save.reset(); // "Not saved" was about what was there before
    setMarked({ day, marks: { ...marks, [student.id]: as }, tried });
  };
  const clock = () => (day === today ? schoolTime(timeZone) : null);
  const row = (student: RollRow) => {
    const shown = shownMark(student, marks);
    return (
      <View key={student.id}>
        <StudentStatus
          name={student.full_name}
          status={shown?.status ?? null}
          next={markAfter(student, marks, null, tried)?.status ?? null}
          onPress={() => mark(student, markAfter(student, marks, clock(), tried))}
        />
        {student.reported && <AppText color={colors.quiet}>{`Reported by a parent: ${student.reported.reason}`}</AppText>}
        {shown?.status === 'late' && (
          <TextLink
            label={shown.arrived_at === null ? 'Add the time' : arrivalText(shown.arrived_at)}
            hint={`Changes when ${student.full_name} arrived`}
            onPress={() => setTiming(student)}
          />
        )}
      </View>
    );
  };

  return (
    <Screen
      onRefresh={refresh}
      refreshing={refreshing}
      footer={
        students.length > 0 && (
          <View style={styles.footer}>
            {notSaved && (
              <AppText accessibilityRole="alert" weight="medium">
                Not saved. Check the connection and try again.
              </AppText>
            )}
            <Button
              label={save.isPending ? 'Saving' : notSaved ? 'Retry' : isSaved ? 'Saved' : 'Save attendance'}
              disabled={save.isPending || isSaved}
              onPress={send}
            />
          </View>
        )
      }>
      <View>
        <Header title="Attendance" before={<BackButton to={list} />} />
        <DayButton day={day} onPress={() => guard.askFirst(() => setChoosingDay(true))} />
        <AppText color={colors.quiet}>
          {schoolClass.name}
          {students.length > 0 && `: ${hereText(students.map((student) => shownMark(student, marks)?.status ?? null))}`}
        </AppText>
      </View>
      {students.length > 0 && <AppText>{howToMark(students)}</AppText>}
      {roll.isError && <ErrorState message="Could not load the class. Check the connection and try again." onRetry={() => void roll.refetch()} />}
      {roll.isPending && <Loading />}
      {roll.data?.length === 0 && <EmptyState title="There are no students in this class yet." />}
      <View style={styles.list} pointerEvents={save.isPending ? 'none' : 'auto'}>
        {expected.map(row)}
        {others.map(({ title, rows }) => (
          <View key={title} style={[styles.list, styles.others]}>
            <AppText variant="label" weight="semibold" color={colors.quiet} accessibilityRole="header">
              {`${title} (${rows.length})`}
            </AppText>
            {rows.map(row)}
          </View>
        ))}
      </View>
      {timing && (
        <ArrivalSheet
          name={timing.full_name}
          time={shownMark(timing, marks)?.arrived_at ?? (timing.starts_at || '08:00:00')}
          latest={clock()}
          onChoose={(arrived_at) => mark(timing, { status: 'late', arrived_at })}
          onClose={() => setTiming(null)}
        />
      )}
      {choosingDay && (
        <DaySheet
          title="Which day?"
          today={today}
          direction="earlier"
          chosen={day}
          onChoose={(chosen) => {
            save.reset();
            setMarked({ day: chosen, marks: {}, tried: [] });
            setChosenDay(chosen === today ? null : chosen);
            setChoosingDay(false);
          }}
          onClose={() => setChoosingDay(false)}
        />
      )}
      {guard.question}
    </Screen>
  );
}

type StatusProps = { name: string; status: AttendanceStatus | null; next: AttendanceStatus | null; onPress: () => void };

const NOT_MARKED = 'Not marked';

function StudentStatus({ name, status, next, onPress }: StatusProps) {
  const isQuiet = status === null || status === 'present';
  const words = status === null ? NOT_MARKED : STATUS_WORDS[status];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${words}`}
      accessibilityHint={`Changes to ${next === null ? NOT_MARKED : STATUS_WORDS[next]}`}
      accessibilityLiveRegion="polite"
      onPress={onPress}
      style={({ pressed }) => [styles.row, !isQuiet && styles.changed, pressed && styles.pressed]}>
      <AppText variant="heading" weight="medium" style={styles.name}>
        {name}
      </AppText>
      <AppText weight={isQuiet ? 'regular' : 'semibold'} color={isQuiet ? colors.quiet : colors.pen}>
        {words}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.s },
  others: { marginTop: spacing.m },
  row: {
    minHeight: touch.target,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    alignContent: 'center',
    justifyContent: 'space-between',
    columnGap: spacing.m,
    paddingHorizontal: spacing.m,
    paddingVertical: spacing.s,
    borderRadius: corners.card,
    borderWidth: 1,
    borderColor: colors.rule,
    backgroundColor: colors.card,
  },
  changed: { borderColor: colors.pen, backgroundColor: colors.penTint },
  name: { flexShrink: 1, minWidth: 0, maxWidth: '100%' }, // so that a browser breaks a very long word
  footer: { gap: spacing.s },
  pressed: { opacity: 0.7 },
});
