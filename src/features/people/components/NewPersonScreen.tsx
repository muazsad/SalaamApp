import { useRouter } from 'expo-router';
import { useState } from 'react';

import { BackButton } from '@/components/BackButton';
import { Section } from '@/components/Section';
import { Header } from '@/components/Header';
import { useLeaveGuard } from '@/components/LeaveGuard';
import { Screen } from '@/components/Screen';
import { useDraft } from '@/lib/useDraft';

import { addPerson } from '../api';
import { type DetailsDraft, readDetails, startDetails, startTeaching, type TeachingDraft, tidyName } from '../form';
import { useSave } from '../hooks';
import type { Details, NewPerson } from '../types';
import { notSaved } from '../wording';
import { ChildrenField } from './StudentsField';
import { DetailsFields } from './DetailsFields';
import { SaveArea } from './SaveArea';
import { TeachingFields } from './TeachingFields';
import { type ManageProps, WithEveryone } from './WithEveryone';

const LIST = '/staff/manage/people';

export type Role = 'teacher' | 'parent';
type Props = { role: Role; childId?: string };

/** Adds a login. Someone who is both a teacher and a parent is added as one, and gets the rest on their own page. */
export function NewPersonScreen({ role, childId }: Props) {
  const title = role === 'teacher' ? 'Add a teacher' : 'Add a parent';
  return (
    <WithEveryone title={title} back={LIST}>
      {(props) => <NewPersonForm title={title} role={role} childId={childId} {...props} />}
    </WithEveryone>
  );
}

function NewPersonForm({ title, role, childId, everyone, today }: Props & ManageProps & { title: string }) {
  const router = useRouter();
  const isTeacher = role === 'teacher';
  const form = useDraft((): DetailsDraft & TeachingDraft & { child_ids: string[] } => ({
    ...startDetails(),
    ...startTeaching(),
    child_ids: everyone.students.some(({ id }) => id === childId) && childId ? [childId] : [],
  }));
  const { draft, change } = form;
  const save = useSave(addPerson);
  const [sent, setSent] = useState<Details | null>(null);
  const [tried, setTried] = useState(false); // nothing is called wrong before it has been filled in
  const guard = useLeaveGuard({ edited: form.edited, saving: save.isPending, message: 'What you entered for this person will be lost.', onLeave: () => {} });

  const read = readDetails(draft, { email: isTeacher });
  const lacks = isTeacher
    ? tidyName(draft.display_name) === '' && 'Enter the name that parents see'
    : draft.child_ids.length === 0 && 'No child is chosen yet';

  const send = () => {
    setTried(true);
    if (!('details' in read)) return;
    const person: NewPerson = {
      details: read.details,
      staff: isTeacher ? { display_name: tidyName(draft.display_name), is_admin: draft.is_admin, class_ids: draft.class_ids } : null,
      child_ids: isTeacher ? [] : draft.child_ids,
    };
    setSent(read.details);
    save.mutate([person], {
      onSuccess: (personId) => {
        guard.stop();
        router.replace({ pathname: '/staff/manage/people/[personId]', params: { personId } });
      },
    });
  };
  return (
    <Screen>
      <Header title={title} before={<BackButton to={LIST} />} />
      <Section>
        <DetailsFields draft={draft} onChange={change} problems={tried && 'problems' in read ? read.problems : {}} withPhone={!isTeacher} />
        {isTeacher ? (
          <TeachingFields draft={draft} onChange={change} classes={everyone.classes} />
        ) : (
          <ChildrenField everyone={everyone} today={today} chosen={draft.child_ids} onChange={(child_ids) => change({ child_ids })} />
        )}
        <SaveArea
          label={isTeacher ? 'Add the teacher' : 'Add the parent'}
          lacks={lacks || null}
          edited
          saving={save.isPending}
          problem={save.error && notSaved(save.error, { people: everyone.people, typed: sent ?? undefined })}
          onSave={send}
        />
      </Section>
      {guard.question}
    </Screen>
  );
}
