import { useRouter, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Icon } from '@/components/Icon';
import { useLeaveGuard } from '@/components/LeaveGuard';
import { Loading } from '@/components/Loading';
import { useOneScroll } from '@/components/useStacked';
import { useSchool } from '@/features/students/hooks';
import type { School } from '@/features/students/types';
import type { Day } from '@/lib/dates';
import { useToday } from '@/lib/useToday';
import { colors, spacing, touch } from '@/theme';

import { useChangeLesson, useClassDay } from '../hooks';
import { afterSave, isAway, isNew, partName, partsOf, recordOf, samePart } from '../lesson';
import type { Part, Student } from '../types';
import { notDone } from '../problems';
import { FinishedJuzSheet } from './FinishedJuzSheet';
import { RecordForm } from './RecordForm';

export type RecordParams = { classId: string; day: Day; studentId: string; part: Part };

const FIRST_DHOR: Part = { kind: 'dhor', slot: 1 };
const SECOND_DHOR: Part = { kind: 'dhor', slot: 2 };

type Props = RecordParams & {
  /** Shows another part, of this student or the next, in the same screen. */
  onGo: (to: { studentId: string; part: Part }) => void;
};

const LOAD_FAILED = 'Could not load the class. Check the connection and try again.';

/** Only opens for one of this teacher's own classes: they may read their own child in another one too. */
export function RecordScreen(props: Props) {
  const school = useSchool();
  const backToList = useBackToList(props);
  if (school.data?.classes.some(({ id }) => id === props.classId)) return <Lesson {...props} school={school.data} />;
  return (
    <Page isTest={props.part.kind === 'juz_test'} onBack={backToList}>
      {school.data ? (
        <EmptyState title="This is not one of your classes." />
      ) : school.isError ? (
        <ErrorState message={LOAD_FAILED} onRetry={() => void school.refetch()} />
      ) : (
        <Loading />
      )}
    </Page>
  );
}

function useBackToList({ part, classId, day }: RecordParams): () => void {
  const router = useRouter();
  const list: Href = part.kind === 'juz_test' ? { pathname: '/staff/record/juz-test', params: { classId, day } } : '/staff/record';
  return () => (router.canDismiss() ? router.dismissTo(list) : router.replace(list));
}

type PageProps = {
  isTest: boolean;
  onBack: () => void;
  /** While something is being saved, leaving waits for the answer. */
  waiting?: boolean;
  /** What was just saved. */
  saved?: string | null;
  children: ReactNode;
};

function Page({ isTest, onBack, waiting = false, saved = null, children }: PageProps) {
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isTest ? 'Back to juz tests' : 'Back to the class'}
          disabled={waiting}
          onPress={onBack}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
          <Icon name="back" color={colors.thread} />
          <AppText variant="control" weight="medium" color={colors.thread} style={styles.backText}>
            {isTest ? 'Juz tests' : 'Class'}
          </AppText>
        </Pressable>
        {saved !== null && (
          <AppText variant="label" color={colors.quiet} accessibilityLiveRegion="polite" style={styles.saved}>
            {saved}
          </AppText>
        )}
      </View>
      {children}
    </SafeAreaView>
  );
}

/** Loads the student, asks before anything unsaved is lost, and decides where Save goes. */
function Lesson({ classId, day, studentId, part, onGo, school }: Props & { school: School }) {
  const today = useToday(school.time_zone);
  const of = { classId, day, today, timeZone: school.time_zone };
  const students = useClassDay(of);
  const change = useChangeLesson(of);
  const oneScroll = useOneScroll();

  const [edited, setEdited] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [addedDhorFor, setAddedDhorFor] = useState<string | null>(null); // a second dhor nobody has saved yet
  const [finished, setFinished] = useState<number | null>(null);
  const [visit, setVisit] = useState(0); // a new number gives a fresh form for the same part

  const student = students.data?.find(({ id }) => id === studentId);
  const guard = useLeaveGuard({
    edited,
    saving: change.isPending,
    message: `What you entered for ${student?.full_name} will be lost.`,
    onLeave: () => setEdited(false),
  });

  const isTest = part.kind === 'juz_test';
  const leave = useBackToList({ classId, day, studentId, part });
  const backToList = () => {
    guard.stop();
    leave();
  };

  const page = (body: ReactNode) => (
    <Page isTest={isTest} waiting={change.isPending} saved={oneScroll ? null : saved} onBack={() => guard.askFirst(backToList)}>
      {body}
    </Page>
  );

  if (students.data === undefined) {
    return page(students.isError ? <ErrorState message={LOAD_FAILED} onRetry={() => void students.refetch()} /> : <Loading />);
  }
  if (!student) return page(<EmptyState title="This student is not in the class." />);
  // Someone else may mark the student absent while the lesson is being entered. That never takes away
  // what was entered: it can still be saved, and the absence stays as it is.
  if (isAway(student) && !edited) {
    return page(<EmptyState title={`${student.full_name} is marked ${student.attendance}.`} message="Correct the attendance before recording a lesson." />);
  }

  if (isNew(student)) {
    return page(<EmptyState title={`${student.full_name} is not set up yet.`} message="Open the student page from the class list, and set the student up first." />);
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
        problem={change.error && notDone(change.error, change.variables.do === 'delete' ? 'deleted' : 'saved')}
        onEdited={setEdited}
        onPart={(to) => guard.askFirst(() => go({ studentId: student.id, part: to }))}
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
                guard.askFirst(async () => {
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
          problem={change.error && notDone(change.error, 'saved')}
          onFinish={(nextJuz) => {
            change.mutate({ do: 'finish-juz', studentId: student.id, juz: finished, nextJuz }, { onSuccess: closeFinished });
          }}
          onNo={closeFinished}
        />
      )}
      {guard.question}
    </>,
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  header: { flexDirection: 'row', alignItems: 'center', paddingRight: spacing.l },
  back: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: touch.target, paddingHorizontal: spacing.l - spacing.xs },
  backText: { flexShrink: 1 },
  saved: { flex: 1, textAlign: 'right' },
  pressed: { opacity: 0.7 },
});
