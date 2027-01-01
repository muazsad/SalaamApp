import { useRef, useState } from 'react';

import { AppText } from '@/components/AppText';
import { BackButton, useGoBack } from '@/components/BackButton';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { Field } from '@/components/Field';
import { FormPart } from '@/components/FormPart';
import { Header } from '@/components/Header';
import { useLeaveGuard } from '@/components/LeaveGuard';
import { Question } from '@/components/Question';
import { Screen } from '@/components/Screen';
import { Stepper } from '@/components/Stepper';
import { newId } from '@/lib/newId';
import { clockText, LAST_QUARTER, quartersOf, timeOf } from '@/lib/times';
import { useDraft } from '@/lib/useDraft';
import { colors } from '@/theme';

import { addSchedule, changeSchedule, deleteSchedule, saveOnSchedule } from '../api';
import { changesSince, linksSince, MAX_NAME, missingFromSchedule, tidyName, toggledDay, WEEKDAYS } from '../form';
import { useRemove, useSave } from '../hooks';
import type { Schedule, ScheduleRow } from '../types';
import { notSaved } from '../wording';
import { Choices } from './Choices';
import { SaveArea } from './SaveArea';
import { TakersField } from './StudentsField';
import { type ManageProps, WithEveryone } from './WithEveryone';

const LIST = '/staff/manage/schedules';

/** The days and the start of a schedule, and who is on it. Without an id it adds one. */
export function ScheduleScreen({ scheduleId }: { scheduleId?: string }) {
  const title = scheduleId ? 'Schedule' : 'Add a schedule';
  return (
    <WithEveryone title={title} back={LIST}>
      {(props) => {
        const opened = props.everyone.schedules.find(({ id }) => id === scheduleId) ?? null;
        if (opened || !scheduleId) return <ScheduleForm title={title} opened={opened} {...props} />;
        return (
          <Screen>
            <Header title={title} before={<BackButton to={LIST} />} />
            <EmptyState title="This schedule is not there any more." />
          </Screen>
        );
      }}
    </WithEveryone>
  );
}

type Draft = ScheduleRow & { students: string[] };

function ScheduleForm({ title, opened, everyone, today }: ManageProps & { title: string; opened: Schedule | null }) {
  const goBack = useGoBack(LIST);
  const { schedules, settings, students } = everyone;
  const [isNew] = useState(!opened);
  const [id] = useState(() => opened?.id ?? newId());
  const form = useDraft((): Draft => {
    const { name, days, starts_at } = opened ?? { name: '', days: [], starts_at: settings.starts_at };
    return { name, days, starts_at, students: students.filter(({ schedule_id }) => schedule_id === id).map((one) => one.id) };
  });
  const { draft, change } = form;
  const tried = useRef<Draft[]>([form.opened]); // as the page was opened, and every save since
  const save = useSave(async ({ students: chosen, ...row }: Draft) => {
    const before = tried.current;
    tried.current = [...before, { ...row, students: chosen }];
    // An empty new page was never saved, so what differs from it is no correction.
    const changes = changesSince(before.slice(isNew ? 1 : 0).map(({ students: _students, ...one }) => one), row);
    if (isNew) await addSchedule(id, row, changes);
    else await changeSchedule(id, changes);
    await saveOnSchedule(id, linksSince(before.map((one) => one.students), chosen));
  });
  const remove = useRemove(deleteSchedule);
  const guard = useLeaveGuard({
    edited: form.edited,
    saving: save.isPending || remove.isPending,
    message: 'What you entered for this schedule will be lost.',
    onLeave: () => {},
  });
  const close = () => {
    guard.stop();
    goBack();
  };
  // A day on which the school is closed can only be taken away.
  const days = WEEKDAYS.filter(({ day }) => settings.school_days.includes(day) || draft.days.includes(day));
  return (
    <Screen>
      <Header title={title} before={<BackButton to={LIST} />} />
      <Card>
        <Field label="Name of the schedule" value={draft.name} onChangeText={(name) => change({ name })} maxLength={MAX_NAME} placeholder="Quran only" autoCorrect={false} />
        <FormPart title="Days">
          <Choices
            choices={days.map(({ day, name }) => ({ id: String(day), label: name, caption: settings.school_days.includes(day) ? undefined : 'Not a school day' }))}
            chosen={draft.days.map(String)}
            onPress={(day) => change({ days: toggledDay(draft.days, Number(day)) })}
          />
        </FormPart>
        <FormPart title="Start of the day">
          <Stepper
            label="They start at"
            value={quartersOf(draft.starts_at)}
            say={(quarters) => clockText(timeOf(quarters))}
            min={0}
            max={LAST_QUARTER}
            onChange={(quarters) => quarters !== null && change({ starts_at: timeOf(quarters) })}
          />
        </FormPart>
        <TakersField
          title="Students on this schedule"
          question="Who is on it?"
          about={({ schedule_id }) => (schedule_id === id ? undefined : schedules.find((one) => one.id === schedule_id)?.name)}
          everyone={everyone}
          today={today}
          chosen={draft.students}
          onChange={(chosen) => change({ students: chosen })}
        />
        <AppText variant="label" color={colors.quiet}>
          A student is on one schedule at most. Choosing someone who is on another one moves them here.
        </AppText>
        <SaveArea
          label="Save the schedule"
          lacks={missingFromSchedule(draft)}
          edited={form.edited}
          saving={save.isPending}
          problem={save.error && notSaved(save.error, { named: 'schedule' })}
          onSave={() => save.mutate([{ ...draft, name: tidyName(draft.name) }], { onSuccess: close })}
        />
      </Card>
      {opened && (
        <DeleteSchedule
          name={opened.name}
          deleting={remove.isPending}
          problem={remove.error && notSaved(remove.error, { done: 'deleted' })}
          onDelete={() => remove.mutate([id], { onSuccess: close })}
        />
      )}
      {guard.question}
    </Screen>
  );
}

function DeleteSchedule({ name, deleting, problem, onDelete }: { name: string; deleting: boolean; problem: string | null; onDelete: () => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      {problem !== null && (
        <AppText accessibilityRole="alert" weight="medium">
          {problem}
        </AppText>
      )}
      <Button kind="plain" label={deleting ? 'Deleting' : 'Delete the schedule'} disabled={deleting} onPress={() => setAsking(true)} />
      {asking && (
        <Question
          title={`Delete ${name}?`}
          message="Its students come on every school day again. Nothing that was recorded changes."
          yes="Delete"
          no="Keep the schedule"
          onYes={() => {
            setAsking(false);
            onDelete();
          }}
          onNo={() => setAsking(false)}
        />
      )}
    </>
  );
}
