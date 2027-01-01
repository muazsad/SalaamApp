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
import { MonthSheet } from '@/components/MonthSheet';
import { Question } from '@/components/Question';
import { Screen } from '@/components/Screen';
import { fullDate } from '@/features/children/days';
import type { Day } from '@/lib/dates';
import { newId } from '@/lib/newId';

import { addBreak, changeBreak, deleteBreak } from '../api';
import { type BreakDraft, changesSince, MAX_NAME, missingFromBreak, startingOn, tidyName } from '../form';
import { useDraft, useRemove, useSave } from '../hooks';
import type { BreakRow, SchoolBreak } from '../types';
import { notSaved } from '../wording';
import { SaveArea } from './SaveArea';
import { WithEveryone } from './WithEveryone';

const LIST = '/staff/manage/breaks';

/** The name of a school break, and its first and last day. Without an id it adds one. */
export function BreakScreen({ breakId }: { breakId?: string }) {
  const title = breakId ? 'School break' : 'Add a break';
  return (
    <WithEveryone title={title} back={LIST}>
      {({ everyone, today }) => {
        const opened = everyone.breaks.find(({ id }) => id === breakId) ?? null;
        if (opened || !breakId) return <BreakForm title={title} opened={opened} today={today} />;
        return (
          <Screen>
            <Header title={title} before={<BackButton to={LIST} />} />
            <EmptyState title="This break is not there any more." />
          </Screen>
        );
      }}
    </WithEveryone>
  );
}

function BreakForm({ title, opened, today }: { title: string; opened: SchoolBreak | null; today: Day }) {
  const goBack = useGoBack(LIST);
  const tried = useRef<BreakRow[]>(opened ? [opened] : []); // as the page was opened, and every save since
  const [isNew] = useState(!opened);
  const [id] = useState(() => opened?.id ?? newId());
  const form = useDraft((): BreakDraft => ({ name: opened?.name ?? '', starts_on: opened?.starts_on ?? null, ends_on: opened?.ends_on ?? null }));
  const { draft, change } = form;
  const [choosing, setChoosing] = useState<'first' | 'last' | null>(null);
  const save = useSave((row: BreakRow) => {
    const changes = changesSince(tried.current, row);
    tried.current.push(row);
    return isNew ? addBreak(id, row, changes) : changeBreak(id, changes);
  });
  const remove = useRemove(deleteBreak);
  const guard = useLeaveGuard({
    edited: form.edited,
    saving: save.isPending || remove.isPending,
    message: 'What you entered for this break will be lost.',
    onLeave: () => {},
  });
  const close = () => {
    guard.stop();
    goBack();
  };
  const choose = (changes: Partial<BreakDraft>) => {
    change(changes);
    setChoosing(null);
  };
  const { starts_on, ends_on } = draft;
  return (
    <Screen>
      <Header title={title} before={<BackButton to={LIST} />} />
      <Card>
        <Field label="Name of the break" value={draft.name} onChangeText={(name) => change({ name })} maxLength={MAX_NAME} placeholder="Spring break" />
        <FormPart title="First day without school">
          <Button kind="plain" label={starts_on ? fullDate(starts_on, today) : 'Choose the first day'} onPress={() => setChoosing('first')} />
        </FormPart>
        {starts_on && ends_on && (
          <FormPart title="Last day without school">
            <Button kind="plain" label={fullDate(ends_on, today)} onPress={() => setChoosing('last')} />
          </FormPart>
        )}
        <SaveArea
          label="Save the break"
          lacks={missingFromBreak(draft)}
          edited={form.edited}
          saving={save.isPending}
          problem={save.error && notSaved(save.error)}
          onSave={() => starts_on && ends_on && save.mutate([{ name: tidyName(draft.name), starts_on, ends_on }], { onSuccess: close })}
        />
      </Card>
      {opened && (
        <DeleteBreak
          name={opened.name}
          deleting={remove.isPending}
          problem={remove.error && notSaved(remove.error, { done: 'deleted' })}
          onDelete={() => remove.mutate([id], { onSuccess: close })}
        />
      )}
      {choosing === 'first' && (
        <MonthSheet title="First day without school" chosen={starts_on} opensOn={today} onChoose={(day) => choose(startingOn(draft, day))} onClose={() => setChoosing(null)} />
      )}
      {choosing === 'last' && starts_on && (
        <MonthSheet title="Last day without school" chosen={ends_on} opensOn={starts_on} from={starts_on} onChoose={(day) => choose({ ends_on: day })} onClose={() => setChoosing(null)} />
      )}
      {guard.question}
    </Screen>
  );
}

function DeleteBreak({ name, deleting, problem, onDelete }: { name: string; deleting: boolean; problem: string | null; onDelete: () => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      {problem !== null && (
        <AppText accessibilityRole="alert" weight="medium">
          {problem}
        </AppText>
      )}
      <Button kind="plain" label={deleting ? 'Deleting' : 'Delete the break'} disabled={deleting} onPress={() => setAsking(true)} />
      {asking && (
        <Question
          title={`Delete ${name}?`}
          message="Its days count as school days again."
          yes="Delete"
          no="Keep the break"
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
