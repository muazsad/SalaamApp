import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Grid } from '@/components/Grid';
import { Header } from '@/components/Header';
import { Icon } from '@/components/Icon';
import { Loading } from '@/components/Loading';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { Tile } from '@/components/Tile';
import { AccountButton } from '@/features/auth/components/AccountButton';
import { dayText, type Day } from '@/lib/dates';
import { useToday } from '@/lib/useToday';
import { colors, corners, spacing, touch } from '@/theme';

import { useClassDay, useStaffHome } from '../hooks';
import { classList, hereText, matches, partToOpen, SEARCH_FROM } from '../lesson';
import type { StaffHome, Student } from '../types';
import { DaySheet } from './DaySheet';
import { StudentRow } from './StudentRow';

const LOAD_FAILED = 'Could not load the class. Check the connection and try again.';

/** The staff home: who still needs a lesson today. */
export function ClassScreen() {
  const home = useStaffHome();
  if (home.data === undefined) {
    return (
      <Screen>
        <Header title="Today's class" after={<AccountButton />} />
        {home.isError ? <ErrorState message={LOAD_FAILED} onRetry={() => void home.refetch()} /> : <Loading />}
      </Screen>
    );
  }
  if (home.data.classes.length === 0) {
    return (
      <Screen>
        <Header title="Today's class" after={<AccountButton />} />
        <EmptyState title="You do not have a class yet." message="An admin can add you to one." />
      </Screen>
    );
  }
  return <ClassList home={home.data} />;
}

function ClassList({ home }: { home: StaffHome }) {
  const router = useRouter();
  const today = useToday(home.time_zone);
  const [chosenDay, setChosenDay] = useState<Day | null>(null); // null follows today, also past midnight
  const [classId, setClassId] = useState(home.classes[0].id);
  const [choosingDay, setChoosingDay] = useState(false);
  const [pulled, setPulled] = useState(false);
  const [search, setSearch] = useState('');
  const day = chosenDay ?? today;
  const students = useClassDay(classId, day);

  const refresh = async () => {
    setPulled(true);
    await students.refetch();
    setPulled(false);
  };
  const open = (student: Student) => {
    const { kind, slot } = partToOpen(student);
    router.push({ pathname: '/staff/record/[studentId]', params: { studentId: student.id, classId, day, kind, slot } });
  };

  const all = students.data;
  const list = classList(all?.filter(({ full_name }) => matches(full_name, search)) ?? []);
  const here = all && hereText(all);

  return (
    <Screen onRefresh={() => void refresh()} refreshing={pulled}>
      <View>
        <Header title={day === today ? "Today's class" : 'Earlier class'} after={<AccountButton />} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${dayText(day)}, choose another day`}
          onPress={() => setChoosingDay(true)}
          style={({ pressed }) => [styles.day, pressed && styles.pressed]}>
          <AppText weight="medium" color={colors.pen} style={styles.dayText}>
            {dayText(day)}
          </AppText>
          <Icon name="down" color={colors.pen} />
        </Pressable>
        {all && all.length > 0 && (
          <AppText color={colors.quiet}>
            {`${home.classes.find(({ id }) => id === classId)?.name}: ${here ?? 'attendance not taken yet'}`}
          </AppText>
        )}
      </View>
      {/* Goes away when api.ts is connected to the database. */}
      <AppText style={styles.practice}>These are practice students. Nothing you record here is kept, and no parent sees it.</AppText>
      {day !== today && <Button kind="plain" label="Back to today" onPress={() => setChosenDay(null)} />}

      {home.classes.length > 1 && (
        <Grid cell={150} most={2}>
          {home.classes.map(({ id, name }) => (
            <Tile
              key={id}
              label={name}
              accessibilityLabel={name}
              selected={id === classId}
              onPress={() => {
                setClassId(id);
                setSearch('');
              }}
            />
          ))}
        </Grid>
      )}
      {all && all.length >= SEARCH_FROM && (
        <TextField accessibilityLabel="Search for a student" placeholder="Search for a student" value={search} onChangeText={setSearch} autoCorrect={false} />
      )}

      {students.isError && <ErrorState message={LOAD_FAILED} onRetry={() => void students.refetch()} />}
      {students.isPending && <Loading />}
      {all?.length === 0 && <EmptyState title="There are no students in this class yet." />}
      {all && all.length > 0 && list.toDo.length + list.finished.length + list.away.length === 0 && (
        <EmptyState title={`Nobody here is called "${search.trim()}".`} />
      )}

      <Section title="Still to record" students={list.toDo} onOpen={open} />
      <Section title="Finished" students={list.finished} onOpen={open} />
      <Section title="Not here" students={list.away} onOpen={open} />

      {all && all.length > 0 && (
        <Button
          kind="plain"
          label="Record a juz test"
          onPress={() => router.push({ pathname: '/staff/record/juz-test', params: { classId, day } })}
        />
      )}
      {choosingDay && (
        <DaySheet
          title="Which day?"
          today={today}
          direction="earlier"
          chosen={day}
          onChoose={(chosen) => {
            setChosenDay(chosen === today ? null : chosen);
            setChoosingDay(false);
          }}
          onClose={() => setChoosingDay(false)}
        />
      )}
    </Screen>
  );
}

function Section({ title, students, onOpen }: { title: string; students: Student[]; onOpen: (student: Student) => void }) {
  if (students.length === 0) return null;
  return (
    <View style={styles.section}>
      <AppText variant="label" weight="semibold" color={colors.quiet} accessibilityRole="header">
        {`${title} (${students.length})`}
      </AppText>
      {students.map((student) => (
        <StudentRow key={student.id} student={student} onPress={() => onOpen(student)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  day: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: touch.target },
  dayText: { flexShrink: 1 },
  practice: { padding: spacing.m, borderRadius: corners.card, borderWidth: 1, borderColor: colors.edge, backgroundColor: colors.card },
  section: { gap: spacing.s },
  pressed: { opacity: 0.7 },
});
