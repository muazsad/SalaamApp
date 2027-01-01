import { type ReactNode, useState } from 'react';
import { Share } from 'react-native';

import { AppText } from '@/components/AppText';
import { BackButton, useGoBack } from '@/components/BackButton';
import { Button } from '@/components/Button';
import { Section } from '@/components/Section';
import { EmptyState } from '@/components/EmptyState';
import { Header } from '@/components/Header';
import { useLeaveGuard } from '@/components/LeaveGuard';
import { Question } from '@/components/Question';
import { Screen } from '@/components/Screen';
import { TextsSection } from '@/features/texting/components/TextsSection';
import { type ToSend, useDraft } from '@/lib/useDraft';
import { colors } from '@/theme';

import { changeDetails, changeStaff, makeTeacher, removePerson, saveChildren } from '../api';
import { changedDetails, phoneText, readDetails, startDetails, startTeaching, type TeachingDraft, tidyDetails, tidyName } from '../form';
import { useRefreshEveryone, useRemove, useSave } from '../hooks';
import type { Everyone, Person } from '../types';
import { invitationText, listed, messagesText, notSaved } from '../wording';
import { ChildrenField } from './StudentsField';
import { DetailsFields } from './DetailsFields';
import { SaveArea } from './SaveArea';
import { ActiveChoice, TeachingFields } from './TeachingFields';
import { LoadProblem, type ManageProps, WithEveryone } from './WithEveryone';

const LIST = '/staff/manage/people';

export function PersonScreen({ personId }: { personId: string }) {
  return (
    <WithEveryone title="Person" back={LIST}>
      {(props) => {
        const person = props.everyone.people.find(({ id }) => id === personId);
        if (person) return <PersonPage person={person} {...props} />;
        return (
          <Screen>
            <Header title="Person" before={<BackButton to={LIST} />} />
            <EmptyState title="This login is not there any more." />
          </Screen>
        );
      }}
    </WithEveryone>
  );
}

/** The part of the page that is open to be changed. Only one at a time, so there is one Save button. */
type Part = 'details' | 'teaching' | 'children' | 'texts';

/** What a form tells the page, which asks before anything entered is lost. */
type FormProps = { onEdited: (edited: boolean) => void; onSaving: (saving: boolean) => void; onClose: () => void; onSaved: () => void };

function PersonPage({ person, everyone, today }: ManageProps & { person: Person }) {
  const goBack = useGoBack(LIST);
  const { refreshing, onRefresh } = useRefreshEveryone();
  const [open, setOpen] = useState<Part | null>(null);
  const [edited, setEdited] = useState(false);
  const [saving, setSaving] = useState(false);
  const remove = useRemove(removePerson);
  const isMe = person.id === everyone.me;
  const close = () => {
    setOpen(null);
    setEdited(false);
    setSaving(false);
  };
  const guard = useLeaveGuard({
    edited,
    saving: saving || remove.isPending,
    message: `What you changed for ${person.full_name} will be lost.`,
    onLeave: close,
  });
  const form: FormProps = { onEdited: setEdited, onSaving: setSaving, onClose: () => guard.askFirst(close), onSaved: close };
  const changeButton = (part: Part, label = 'Change') => open === null && <Button kind="plain" label={label} onPress={() => setOpen(part)} />;

  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing}>
      <Header title={person.full_name} before={<BackButton to={LIST} />} />
      <LoadProblem />
      <Section title="Contact">
        {open === 'details' ? (
          <DetailsForm person={person} people={everyone.people} {...form} />
        ) : (
          <>
            {person.email !== null && <AppText>{person.email}</AppText>}
            {person.phone !== null && <AppText>{phoneText(person.phone)}</AppText>}
            {person.email === null && <AppText>Cannot sign in without an email.</AppText>}
            <AppText color={colors.quiet}>{messagesText(person)}</AppText>
            {person.email !== null && !isMe && <ShareInvitation school={everyone.settings.school_name} email={person.email} />}
            {changeButton('details', 'Change the name or contact')}
          </>
        )}
      </Section>
      <Section title="Teaching">
        {open === 'teaching' ? (
          <TeachingForm person={person} everyone={everyone} isMe={isMe} {...form} />
        ) : (
          <Teaching person={person} everyone={everyone} button={changeButton('teaching', person.staff ? 'Change the teaching' : 'Make this person a teacher')} />
        )}
      </Section>
      <Section title="Children">
        {open === 'children' ? (
          <ChildrenForm person={person} everyone={everyone} today={today} {...form} />
        ) : (
          <>
            <AppText color={person.child_ids.length > 0 ? colors.ink : colors.quiet}>
              {listed(everyone.students.filter(({ id }) => person.child_ids.includes(id)).map(({ full_name }) => full_name)) || 'Not a parent of a student.'}
            </AppText>
            {changeButton('children', person.child_ids.length > 0 ? 'Change the children' : 'Link children')}
          </>
        )}
      </Section>
      {person.child_ids.length > 0 && (
        <TextsSection person={person} today={today} timeZone={everyone.settings.time_zone} open={open === 'texts'} button={(label) => changeButton('texts', label)} {...form} />
      )}
      <Section title="Login">
        {isMe ? (
          <AppText>This is you. To delete your own account, open Account from the first screen.</AppText>
        ) : (
          <RemoveLogin
            person={person}
            removing={remove.isPending}
            problem={remove.error && notSaved(remove.error, { done: 'removed' })}
            onRemove={() =>
              remove.mutate([person.id], {
                onSuccess: () => {
                  guard.stop();
                  goBack();
                },
              })
            }
          />
        )}
      </Section>
      {guard.question}
    </Screen>
  );
}

function ShareInvitation({ school, email }: { school: string; email: string }) {
  const [failed, setFailed] = useState(false);
  const share = async () => {
    try {
      await Share.share({ message: invitationText({ school, email }) });
      setFailed(false);
    } catch (error) {
      // A browser reports it as an error when someone closes its share sheet. A phone does not.
      setFailed(!(error instanceof Error && error.name === 'AbortError'));
    }
  };
  return (
    <>
      <Button label="Share invitation" onPress={() => void share()} />
      {failed && (
        <AppText accessibilityRole="alert" weight="medium">
          This phone could not open its share sheet.
        </AppText>
      )}
    </>
  );
}

function DetailsForm({ person, people, onEdited, onSaving, onClose, onSaved }: FormProps & { person: Person; people: Person[] }) {
  const form = useDraft(() => startDetails(person), { tidy: tidyDetails, onEdited });
  const save = useSave(changeDetails);
  const [tried, setTried] = useState(false);
  const read = readDetails(form.draft, { email: person.staff !== null || person.email !== null });
  const details = 'details' in read ? read.details : null;
  const send = () => {
    setTried(true);
    if (!details) return;
    onSaving(true);
    save.mutate([person.id, changedDetails(details, form.send().changes)], { onSuccess: onSaved, onError: () => onSaving(false) });
  };
  return (
    <>
      <DetailsFields
        draft={form.draft}
        onChange={form.change}
        problems={tried && 'problems' in read ? read.problems : {}}
        withPhone={person.staff === null || person.child_ids.length > 0 || person.phone !== null}
      />
      {person.email !== null && details !== null && details.email !== person.email && (
        <AppText>From now on they sign in with the new email. A phone that is signed in with the old one is signed out.</AppText>
      )}
      <SaveArea
        label="Save the changes"
        edited={form.edited}
        saving={save.isPending}
        problem={save.error && notSaved(save.error, { people, typed: details ?? undefined })}
        onSave={send}
        onCancel={onClose}
      />
    </>
  );
}

function Teaching({ person: { staff }, everyone, button }: { person: Person; everyone: Everyone; button: ReactNode }) {
  if (!staff) {
    return (
      <>
        <AppText color={colors.quiet}>Not a teacher.</AppText>
        {button}
      </>
    );
  }
  const classes = everyone.classes.filter(({ id }) => staff.class_ids.includes(id)).map(({ name }) => name);
  return (
    <>
      <AppText>{`Parents see: ${staff.display_name}`}</AppText>
      <AppText>{classes.length > 0 ? `Teaches ${listed(classes)}` : 'No class yet'}</AppText>
      {staff.is_admin && <AppText>Admin: sees every class, adds people, and changes the school</AppText>}
      {!staff.is_active && <AppText>Does not work at the school now, so the staff view is closed.</AppText>}
      {button}
    </>
  );
}

function TeachingForm({ person, everyone, isMe, onEdited, onSaving, onClose, onSaved }: FormProps & { person: Person; everyone: Everyone; isMe: boolean }) {
  const form = useDraft(() => startTeaching(person), { tidy: (typed) => ({ ...typed, display_name: tidyName(typed.display_name) }), onEdited });
  const { draft, change } = form;
  const save = useSave(async ({ changes: { class_ids: _, ...changes }, links }: ToSend<TeachingDraft>) => {
    const { class_ids: __, ...row } = { ...draft, display_name: tidyName(draft.display_name) };
    if (person.staff) await changeStaff(person.id, changes, links('class_ids'));
    else await makeTeacher(person.id, row, changes, links('class_ids'));
  });
  const lacks = person.email === null ? 'Add an email first' : tidyName(draft.display_name) === '' ? 'Enter the name that parents see' : null;
  const send = () => {
    onSaving(true);
    save.mutate([form.send()], { onSuccess: onSaved, onError: () => onSaving(false) });
  };
  return (
    <>
      {person.email === null && <AppText>A teacher works in the app, so they need an email to sign in.</AppText>}
      {!person.staff && person.child_ids.length > 0 && <AppText>They are signed out once, and sign in again with a new code.</AppText>}
      <TeachingFields draft={draft} onChange={change} classes={everyone.classes} isMe={isMe} />
      {person.staff && !isMe && <ActiveChoice draft={draft} onChange={change} />}
      <SaveArea
        label={person.staff ? 'Save the teaching' : 'Make this person a teacher'}
        lacks={lacks}
        edited={form.edited}
        saving={save.isPending}
        problem={save.error && notSaved(save.error)}
        onSave={send}
        onCancel={onClose}
      />
    </>
  );
}

function ChildrenForm({ person, everyone, today, onEdited, onSaving, onClose, onSaved }: FormProps & ManageProps & { person: Person }) {
  const form = useDraft(() => ({ child_ids: person.child_ids }), { onEdited });
  const save = useSave(saveChildren);
  const send = () => {
    onSaving(true);
    save.mutate([person.id, form.send().links('child_ids')], { onSuccess: onSaved, onError: () => onSaving(false) });
  };
  return (
    <>
      <ChildrenField
        everyone={everyone}
        today={today}
        chosen={form.draft.child_ids}
        onChange={(child_ids) => form.change({ child_ids })}
      />
      <SaveArea
        label="Save the children"
        edited={form.edited}
        saving={save.isPending}
        problem={save.error && notSaved(save.error)}
        onSave={send}
        onCancel={onClose}
      />
    </>
  );
}

type RemoveProps = { person: Person; removing: boolean; problem: string | null; onRemove: () => void };

function RemoveLogin({ person, removing, problem, onRemove }: RemoveProps) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <AppText>Removing the login deletes the name, email and phone number. The students and their records stay.</AppText>
      {problem !== null && (
        <AppText accessibilityRole="alert" weight="medium">
          {problem}
        </AppText>
      )}
      <Button kind="plain" label={removing ? 'Removing' : 'Remove this login'} disabled={removing} onPress={() => setAsking(true)} />
      {asking && (
        <Question
          title={`Remove the login of ${person.full_name}?`}
          message={
            person.staff
              ? 'They can no longer open the app, and their name disappears from the notes they wrote. To keep the name there, change the teaching instead and say that they do not work at the school now.'
              : 'They can no longer open the app, and get no more messages. If this is a mistake, you have to add them again.'
          }
          yes="Remove the login"
          no="Keep the login"
          onYes={() => {
            setAsking(false);
            onRemove();
          }}
          onNo={() => setAsking(false)}
        />
      )}
    </>
  );
}
