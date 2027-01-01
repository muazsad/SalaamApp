import { useState } from 'react';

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
import { newId } from '@/lib/newId';
import { type ToSend, useDraft } from '@/lib/useDraft';

import { addAnnouncement, changeAnnouncement, deleteAnnouncement } from '../api';
import { MAX_ANNOUNCEMENT, missingFromAnnouncement, tidyAnnouncement, toggled } from '../form';
import { useRemove, useSave } from '../hooks';
import type { Announcement, AnnouncementRow } from '../types';
import { notSaved } from '../wording';
import { Choices } from './Choices';
import { SaveArea } from './SaveArea';
import { type ManageProps, WithEveryone } from './WithEveryone';

const LIST = '/staff/manage/announcements';
const EVERYONE = 'everyone';

/** What it says and who it is for. Without an id it adds one. */
export function AnnouncementScreen({ announcementId }: { announcementId?: string }) {
  const title = announcementId ? 'Announcement' : 'Write an announcement';
  return (
    <WithEveryone title={title} back={LIST}>
      {(props) => {
        const opened = props.everyone.announcements.find(({ id }) => id === announcementId) ?? null;
        if (opened || !announcementId) return <AnnouncementForm title={title} opened={opened} {...props} />;
        return (
          <Screen>
            <Header title={title} before={<BackButton to={LIST} />} />
            <EmptyState title="This announcement is not there any more." />
          </Screen>
        );
      }}
    </WithEveryone>
  );
}

function AnnouncementForm({ title, opened, everyone: { classes } }: ManageProps & { title: string; opened: Announcement | null }) {
  const goBack = useGoBack(LIST);
  const [isNew] = useState(!opened);
  const [id] = useState(() => opened?.id ?? newId());
  const form = useDraft((): AnnouncementRow => ({ text: opened?.text ?? '', class_ids: opened ? opened.class_ids : [] }), { tidy: tidyAnnouncement });
  const { draft, change } = form;
  const save = useSave((row: AnnouncementRow, { changes, corrected }: ToSend<AnnouncementRow>) => (isNew ? addAnnouncement(id, row, corrected) : changeAnnouncement(id, changes)));
  const remove = useRemove(deleteAnnouncement);
  const guard = useLeaveGuard({
    edited: form.edited,
    saving: save.isPending || remove.isPending,
    message: 'What you wrote will be lost.',
    onLeave: () => {},
  });
  const close = () => {
    guard.stop();
    goBack();
  };
  return (
    <Screen>
      <Header title={title} before={<BackButton to={LIST} />} />
      <Section>
        <Field label="What parents read" value={draft.text} onChangeText={(text) => change({ text })} maxLength={MAX_ANNOUNCEMENT} multiline />
        <FormPart title="Who it is for">
          <Choices
            choices={[{ id: EVERYONE, label: 'Everyone' }, ...classes.map(({ id: classId, name }) => ({ id: classId, label: name }))]}
            chosen={draft.class_ids ?? [EVERYONE]}
            onPress={(chosen) => change({ class_ids: chosen === EVERYONE ? null : toggled(draft.class_ids ?? [], chosen) })}
          />
        </FormPart>
        <SaveArea
          label={isNew ? 'Post the announcement' : 'Save the announcement'}
          lacks={missingFromAnnouncement(draft)}
          edited={form.edited}
          saving={save.isPending}
          problem={save.error && notSaved(save.error)}
          onSave={() => save.mutate([tidyAnnouncement(draft), form.send()], { onSuccess: close })}
        />
      </Section>
      {opened && (
        <DeleteAnnouncement deleting={remove.isPending} problem={remove.error && notSaved(remove.error, { done: 'deleted' })} onDelete={() => remove.mutate([id], { onSuccess: close })} />
      )}
      {guard.question}
    </Screen>
  );
}

function DeleteAnnouncement({ deleting, problem, onDelete }: { deleting: boolean; problem: string | null; onDelete: () => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      {problem !== null && (
        <AppText accessibilityRole="alert" weight="medium">
          {problem}
        </AppText>
      )}
      <Button kind="plain" label={deleting ? 'Deleting' : 'Delete the announcement'} disabled={deleting} onPress={() => setAsking(true)} />
      {asking && (
        <Question
          title="Delete this announcement?"
          message="Parents cannot read it any more."
          yes="Delete"
          no="Keep it"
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
