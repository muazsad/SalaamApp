import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BackButton, useGoBack } from '@/components/BackButton';
import { Button } from '@/components/Button';
import { Section } from '@/components/Section';
import { EmptyState } from '@/components/EmptyState';
import { Field } from '@/components/Field';
import { FormPart } from '@/components/FormPart';
import { Header } from '@/components/Header';
import { useLeaveGuard } from '@/components/LeaveGuard';
import { Question } from '@/components/Question';
import { Screen } from '@/components/Screen';
import { fullDate } from '@/features/children/days';
import { NameRow } from '@/features/recitations/components/StudentRow';
import { newId } from '@/lib/newId';
import { clockText } from '@/lib/times';
import { useDraft } from '@/lib/useDraft';
import { colors } from '@/theme';

import { addStudent, changeStudent, deleteStudent, setLeft } from '../api';
import { hasLeft, MAX_NAME, onlyClass, tidyName } from '../form';
import { useRefreshEveryone, useRemove, useSave } from '../hooks';
import type { Everyone, ManagedStudent, StudentRow } from '../types';
import { messagesText, notSaved, scheduleText } from '../wording';
import { Choices } from './Choices';
import { SaveArea } from './SaveArea';
import { LoadProblem, type ManageProps, WithEveryone } from './WithEveryone';

const LIST = '/staff/manage/students';
const EVERY_DAY = 'every-day'; // no schedule

/** Adds a student, then opens the student's page, where the parents are added. */
export function NewStudentScreen() {
  return (
    <WithEveryone title="Add a student" back={LIST}>
      {({ everyone }) => <NewStudent everyone={everyone} />}
    </WithEveryone>
  );
}

function NewStudent({ everyone }: { everyone: Everyone }) {
  const router = useRouter();
  const [id] = useState(newId);
  const form = useDraft((): Draft => ({ full_name: '', class_id: onlyClass(everyone.classes), schedule_id: null }));
  const save = useSave(addStudent);
  const guard = useLeaveGuard({ edited: form.edited, saving: save.isPending, message: 'What you entered for this student will be lost.', onLeave: () => {} });
  return (
    <Screen>
      <Header title="Add a student" before={<BackButton to={LIST} />} />
      <Section>
        <StudentFields {...form} everyone={everyone} />
        <SaveArea
          label="Add the student"
          lacks={missing(form.draft)}
          edited={form.edited}
          saving={save.isPending}
          problem={save.error && notSaved(save.error)}
          onSave={() =>
            save.mutate([id, { ...form.draft, full_name: tidyName(form.draft.full_name), class_id: form.draft.class_id ?? '' }], {
              onSuccess: () => {
                guard.stop();
                router.replace({ pathname: '/staff/manage/students/[studentId]', params: { studentId: id } });
              },
            })
          }
        />
      </Section>
      {guard.question}
    </Screen>
  );
}

type Draft = Omit<StudentRow, 'class_id'> & { class_id: string | null };

const missing = ({ full_name, class_id }: Draft) => (tidyName(full_name) === '' ? 'Enter a name' : class_id === null ? 'Choose a class' : null);

type FieldsProps = { draft: Draft; change: (changes: Partial<StudentRow>) => void; everyone: Everyone };

function StudentFields({ draft, change, everyone: { classes, schedules, settings } }: FieldsProps) {
  return (
    <>
      <Field label="Name of the student" value={draft.full_name} onChangeText={(full_name) => change({ full_name })} maxLength={MAX_NAME} autoCorrect={false} />
      <FormPart title="Class">
        {classes.length === 0 && <AppText>There are no classes yet. Add one under Classes first.</AppText>}
        <Choices
          choices={classes.map(({ id, name }) => ({ id, label: name }))}
          chosen={draft.class_id === null ? [] : [draft.class_id]}
          onPress={(class_id) => change({ class_id })}
        />
      </FormPart>
      {schedules.length > 0 && (
        <FormPart title="Schedule">
          <Choices
            choices={[
              { id: EVERY_DAY, label: 'Every school day', caption: `From ${clockText(settings.starts_at)}` },
              ...schedules.map((one) => ({ id: one.id, label: one.name, caption: scheduleText(one, settings.school_days) })),
            ]}
            chosen={[draft.schedule_id ?? EVERY_DAY]}
            onPress={(id) => change({ schedule_id: id === EVERY_DAY ? null : id })}
          />
        </FormPart>
      )}
    </>
  );
}

/** What an admin can change about a student. The lessons and the set-up are on the page under Students. */
export function ManageStudentScreen({ studentId }: { studentId: string }) {
  return (
    <WithEveryone title="Student" back={LIST}>
      {(props) => {
        const student = props.everyone.students.find(({ id }) => id === studentId);
        if (student) return <StudentPage student={student} {...props} />;
        return (
          <Screen>
            <Header title="Student" before={<BackButton to={LIST} />} />
            <EmptyState title="This student is not there any more." />
          </Screen>
        );
      }}
    </WithEveryone>
  );
}

const asSaved = ({ full_name, class_id, schedule_id }: ManagedStudent): StudentRow => ({ full_name, class_id, schedule_id });

function StudentPage({ student, everyone, today }: ManageProps & { student: ManagedStudent }) {
  const goBack = useGoBack(LIST);
  const { refreshing, onRefresh } = useRefreshEveryone();
  const save = useSave(changeStudent);
  const left = useSave(setLeft);
  const remove = useRemove(deleteStudent);
  const form = useDraft((): StudentRow => asSaved(student), { tidy: (typed) => ({ ...typed, full_name: tidyName(typed.full_name) }) });
  const [seen, setSeen] = useState(student);
  if (seen.full_name !== student.full_name || seen.class_id !== student.class_id || seen.schedule_id !== student.schedule_id) {
    setSeen(student);
    form.follow(asSaved(student));
  }
  // Nothing is left to save when an answer got lost after all: the student loads again, and is what was typed.
  const { edited } = form;
  const guard = useLeaveGuard({
    edited,
    saving: save.isPending || left.isPending || remove.isPending,
    message: `What you changed for ${student.full_name} will be lost.`,
    onLeave: () => {},
  });
  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing}>
      <Header title={student.full_name} before={<BackButton to={LIST} />} />
      <LoadProblem />
      <Section>
        <StudentFields {...form} everyone={everyone} />
        <SaveArea
          label={edited ? 'Save' : 'Saved'}
          lacks={missing(form.draft)}
          edited={edited}
          saving={save.isPending}
          problem={edited && save.error ? notSaved(save.error) : null}
          onSave={() => {
            const { changes } = form.send();
            save.mutate([student.id, changes], { onSuccess: () => form.saved(changes) });
          }}
        />
      </Section>
      <Parents student={student} people={everyone.people} />
      <Section title="Leaving the school">
        {hasLeft(student, today) ? (
          <>
            <AppText>{`Marked as left on ${fullDate(student.left_on ?? today, today)}. Teachers no longer see ${student.full_name} in the class.`}</AppText>
            <Button kind="plain" label="Back at the school" disabled={left.isPending} onPress={() => left.mutate([student.id, null])} />
          </>
        ) : (
          <>
            <AppText>A student who is marked as left is no longer in the class, but every record is kept.</AppText>
            <Button kind="plain" label="Mark as left" disabled={left.isPending} onPress={() => left.mutate([student.id, today])} />
          </>
        )}
        {left.error && (
          <AppText accessibilityRole="alert" weight="medium">
            {notSaved(left.error)}
          </AppText>
        )}
        <DeleteStudent
          name={student.full_name}
          deleting={remove.isPending}
          problem={remove.error && notSaved(remove.error, { done: 'deleted' })}
          onDelete={() =>
            remove.mutate([student.id], {
              onSuccess: () => {
                guard.stop();
                goBack();
              },
            })
          }
        />
      </Section>
      {guard.question}
    </Screen>
  );
}

function Parents({ student, people }: { student: ManagedStudent; people: Everyone['people'] }) {
  const router = useRouter();
  const parents = people.filter(({ child_ids }) => child_ids.includes(student.id));
  return (
    <Section title="Parents">
      {parents.length === 0 && <AppText color={colors.quiet}>Nobody gets messages about this student yet.</AppText>}
      <View>
        {parents.map((parent) => (
          <NameRow
            key={parent.id}
            name={parent.full_name}
            line={messagesText(parent)}
            onPress={() => router.push({ pathname: '/staff/manage/people/[personId]', params: { personId: parent.id } })}
          />
        ))}
      </View>
      <Button
        kind="plain"
        label="Add a parent"
        onPress={() => router.push({ pathname: '/staff/manage/people/new', params: { role: 'parent', childId: student.id } })}
      />
      <AppText variant="label" color={colors.quiet}>
        To link someone who already has a login, open them under People.
      </AppText>
    </Section>
  );
}

type DeleteProps = { name: string; deleting: boolean; problem: string | null; onDelete: () => void };

/** Asks twice, because it removes every record. */
function DeleteStudent({ name, deleting, problem, onDelete }: DeleteProps) {
  const [asking, setAsking] = useState<'first' | 'second' | null>(null);
  const stop = () => setAsking(null);
  return (
    <>
      {problem !== null && (
        <AppText accessibilityRole="alert" weight="medium">
          {problem}
        </AppText>
      )}
      <Button kind="plain" label={deleting ? 'Deleting' : 'Delete for good'} disabled={deleting} onPress={() => setAsking('first')} />
      {asking === 'first' && (
        <Question
          title={`Delete ${name} for good?`}
          message="This deletes every lesson, juz, test, grade and day of attendance, for teachers and parents too. For a student who has left the school, use Mark as left instead."
          yes="Delete for good"
          no="Keep the student"
          onYes={() => setAsking('second')}
          onNo={stop}
        />
      )}
      {asking === 'second' && (
        <Question
          noFirst
          title="Are you sure?"
          message={`Every record of ${name} will be gone, and nobody can bring it back.`}
          yes="Yes, delete every record"
          no="Keep the student"
          onYes={() => {
            stop();
            onDelete();
          }}
          onNo={stop}
        />
      )}
    </>
  );
}
