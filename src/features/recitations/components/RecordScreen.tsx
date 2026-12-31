import { usePreventRemove, useRouter, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Icon } from '@/components/Icon';
import { Loading } from '@/components/Loading';
import { Question } from '@/components/Question';
import { useOneScroll } from '@/components/useStacked';
import type { Day } from '@/lib/dates';
import { useToday } from '@/lib/useToday';
import { colors, spacing, touch } from '@/theme';

import { useChangeLesson, useClassDay, useStaffHome } from '../hooks';
import { afterSave, isAway, partName, partsOf, recordOf, samePart } from '../lesson';
import type { Part, Student } from '../types';
import { FinishedJuzSheet } from './FinishedJuzSheet';
import { RecordForm } from './RecordForm';

export type RecordParams = { classId: string; day: Day; studentId: string; part: Part };

const FIRST_DHOR: Part = { kind: 'dhor', slot: 1 };
const SECOND_DHOR: Part = { kind: 'dhor', slot: 2 };

type Props = RecordParams & {
  /** Shows another part, of this student or the next, in the same screen. */
  onGo: (to: { studentId: string; part: Part }) => void;
};

/** Loads the student, asks before anything unsaved is lost, and decides where Save goes. */
export function RecordScreen({ classId, day, studentId, part, onGo }: Props) {
  const router = useRouter();
  const home = useStaffHome();
  const students = useClassDay(classId, day);
  const change = useChangeLesson(classId, day);
  const oneScroll = useOneScroll();
  const today = useToday(home.data?.time_zone ?? 'America/New_York');

  const [edited, setEdited] = useState(false);
  const [leave, setLeave] = useState<(() => void) | null>(null); // what waits for an answer
  const [saved, setSaved] = useState<string | null>(null);
  const [addedDhorFor, setAddedDhorFor] = useState<string | null>(null); // a second dhor nobody has saved yet
  const [finished, setFinished] = useState<number | null>(null);
  const [visit, setVisit] = useState(0); // a new number gives a fresh form for the same part

  // While something is being saved, leaving waits: the answer decides where to go.
  const stopGuard = usePreventRemove(edited || change.isPending, ({ repeat }) => !change.isPending && setLeave(() => repeat));

  const isTest = part.kind === 'juz_test';
  const list: Href = isTest ? { pathname: '/staff/record/juz-test', params: { classId, day } } : '/staff/record';
  const backToList = () => {
    stopGuard();
    if (router.canDismiss()) router.dismissTo(list);
    else router.replace(list);
  };
  /** Goes on at once when nothing would be lost, and asks first when something would. */
  const askFirst = (go: () => void) => (edited ? setLeave(() => go) : go());

  const page = (body: ReactNode) => (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isTest ? 'Back to practice juz tests' : 'Back to the practice class'}
          disabled={change.isPending}
          onPress={() => askFirst(backToList)}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
          <Icon name="back" color={colors.pen} />
          <AppText variant="control" weight="semibold" color={colors.pen}>
            {/* Without "practice" once api.ts is connected to the database. */}
            {isTest ? 'Practice juz tests' : 'Practice class'}
          </AppText>
        </Pressable>
        {saved !== null && !oneScroll && (
          <AppText variant="label" color={colors.quiet} accessibilityLiveRegion="polite" style={styles.saved}>
            {saved}
          </AppText>
        )}
      </View>
      {body}
    </SafeAreaView>
  );

  if (students.data === undefined) {
    return page(
      students.isError ? <ErrorState message="Could not load the class. Check the connection and try again." onRetry={() => void students.refetch()} /> : <Loading />,
    );
  }
  const student = students.data.find(({ id }) => id === studentId);
  if (!student) return page(<EmptyState title="This student is not in the class." />);
  if (isAway(student)) {
    return page(<EmptyState title={`${student.full_name} is marked ${student.attendance}.`} message="Correct the attendance before recording a lesson." />);
  }

  const usual = partsOf(student);
  const hasSecond = usual.some((one) => samePart(one, SECOND_DHOR));
  const adding = !hasSecond && (addedDhorFor === student.id || samePart(part, SECOND_DHOR));
  const parts = adding ? [...usual, SECOND_DHOR] : usual;
  // Stopping it changes what is next, which an earlier day never does.
  const mayStopSecond = samePart(part, SECOND_DHOR) && recordOf(student, SECOND_DHOR) === null && (adding || day === today);

  const go = (to: { studentId: string; part: Part }) => {
    setEdited(false);
    change.reset(); // "Not saved" was about the form being left
    setVisit(visit + 1);
    onGo(to);
  };
  const moveOn = (all: readonly Student[]) => {
    setEdited(false);
    const next = isTest ? null : afterSave(all, student.id, parts, part);
    if (next) go(next);
    else backToList();
  };

  const closeFinished = () => {
    setFinished(null);
    backToList();
  };

  return page(
    <>
      <RecordForm
        key={`${student.id} ${part.kind} ${part.slot} ${visit}`}
        form={{ student, part, day, today }}
        parts={parts}
        notice={oneScroll ? saved : null}
        send={(one) =>
          change.mutateAsync(one).then(
            () => true,
            () => false, // the form says so, from `failed`
          )
        }
        sending={change.isPending}
        failed={change.isError ? change.variables.do : null}
        onEdited={setEdited}
        onPart={(to) => askFirst(() => go({ studentId: student.id, part: to }))}
        onAddSecondDhor={
          samePart(part, FIRST_DHOR) && parts.every(({ slot }) => slot === 1)
            ? () => {
                setAddedDhorFor(student.id);
                // An unfinished first dhor is saved first, and Save then goes on to the second.
                if (recordOf(student, FIRST_DHOR) && !edited) go({ studentId: student.id, part: SECOND_DHOR });
              }
            : null
        }
        onRemoveSecondDhor={
          mayStopSecond
            ? () =>
                askFirst(async () => {
                  if (hasSecond && !(await change.mutateAsync({ do: 'remove-second-dhor', studentId: student.id }).catch(() => null))) return;
                  setAddedDhorFor(null);
                  go({ studentId: student.id, part: FIRST_DHOR });
                })
            : null
        }
        onSaved={({ finished: juz }) => {
          setSaved(`Saved: ${student.full_name}, ${partName(part, parts)}`);
          setEdited(false);
          if (juz !== null) setFinished(juz);
          else moveOn(students.data);
        }}
        onDeleted={() => {
          setSaved(`Deleted: ${student.full_name}, ${partName(part, parts)}`);
          setEdited(false);
          setVisit(visit + 1);
        }}
      />
      {finished !== null && (
        <FinishedJuzSheet
          student={student}
          juz={finished}
          sending={change.isPending}
          failed={change.isError}
          onFinish={(nextJuz) => {
            change.mutate({ do: 'finish-juz', studentId: student.id, juz: finished, nextJuz }, { onSuccess: closeFinished });
          }}
          onNo={closeFinished}
        />
      )}
      {leave !== null && (
        <Question
          title="Leave without saving?"
          message={`What you entered for ${student.full_name} will be lost.`}
          yes="Leave"
          no="Keep editing"
          onYes={() => {
            setLeave(null);
            setEdited(false);
            leave();
          }}
          onNo={() => setLeave(null)}
        />
      )}
    </>,
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  header: { flexDirection: 'row', alignItems: 'center', paddingRight: spacing.l },
  back: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: touch.target, paddingHorizontal: spacing.l },
  saved: { flex: 1, textAlign: 'right' },
  pressed: { opacity: 0.7 },
});
