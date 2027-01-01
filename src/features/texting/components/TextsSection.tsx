import { type ReactNode, useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ErrorState } from '@/components/ErrorState';
import { FormPart } from '@/components/FormPart';
import { Loading } from '@/components/Loading';
import { MonthSheet } from '@/components/MonthSheet';
import { Question } from '@/components/Question';
import { Section } from '@/components/Section';
import { fullDate } from '@/features/children/days';
import { Choices } from '@/features/people/components/Choices';
import { SaveArea } from '@/features/people/components/SaveArea';
import { phoneText } from '@/features/people/form';
import { useSave } from '@/features/people/hooks';
import type { Person } from '@/features/people/types';
import type { Day } from '@/lib/dates';
import { newId } from '@/lib/newId';
import { useDraft } from '@/lib/useDraft';
import { colors } from '@/theme';

import { confirmAgain, endAgreement, recordAgreement } from '../api';
import { useTexts } from '../hooks';
import { notDone } from '../problems';
import type { Agreement, How, Texts, Wording } from '../types';
import { agreedText, canGetTexts, confirmationText, endedText, FORMS, stoppedText } from '../wording';

/** What the form tells the page, as the other parts of a person's page do. */
type FormProps = { onEdited: (edited: boolean) => void; onSaving: (saving: boolean) => void; onClose: () => void; onSaved: () => void };
type Props = FormProps & {
  person: Person;
  today: Day;
  timeZone: string;
  /** Whether the form is open. */
  open: boolean;
  /** The button that opens it, or nothing while another part of the page is open. */
  button: (label: string) => ReactNode;
};

/** Whether a parent agreed to get texts, and the form for copying that from paper. Nothing here sends a text. */
export function TextsSection(props: Props) {
  const { data, isError, refetch } = useTexts(props.person.id);
  return (
    <Section title="Texts">
      {data ? <Loaded {...props} texts={data} /> : isError ? <ErrorState message="Could not load whether they agreed to texts." onRetry={() => void refetch()} /> : <Loading />}
    </Section>
  );
}

function Loaded({ person, today, timeZone, open, button, texts, ...form }: Props & { texts: Texts }) {
  const { agreement, wordings, is_on } = texts;
  const where = { today, timeZone };
  const holds = agreement !== null && agreement.ended_by === null;
  const stopped = stoppedText(texts, where);
  if (open) return <AgreementForm person={person} today={today} wordings={wordings} {...form} />;
  return (
    <>
      {!is_on && <AppText color={colors.quiet}>The school does not send texts yet. An agreement can be recorded before it does.</AppText>}
      {holds ? (
        <>
          <AppText>{agreedText(agreement, today)}</AppText>
          <AppText>{confirmationText(agreement, is_on)}</AppText>
          {is_on && agreement.confirmation === 'not_sent' && <TryAgain agreement={agreement} />}
          <TakeBack agreement={agreement} name={person.full_name} />
        </>
      ) : (
        <>
          {/* A STOP that is still on the list says it all, with what to do. */}
          {agreement && !(agreement.ended_by === 'stop' && stopped) && <AppText>{endedText(agreement, where)}</AppText>}
          {stopped !== null && <AppText>{stopped}</AppText>}
          {!agreement && stopped === null && <AppText>They have not agreed to texts, so they get none.</AppText>}
          <WhatIsMissing phone={person.phone} wordings={wordings} />
          {person.phone !== null && canGetTexts(person.phone) && wordings.length > 0 && button('Record an agreement')}
        </>
      )}
    </>
  );
}

/** Why no agreement can be recorded now. */
function WhatIsMissing({ phone, wordings }: { phone: string | null; wordings: readonly Wording[] }) {
  if (phone === null) return <AppText>To record an agreement, add their mobile number under Contact first.</AppText>;
  if (!canGetTexts(phone)) return <AppText>Only numbers in the United States and Canada can get texts.</AppText>;
  if (wordings.length === 0) return <AppText>An agreement can be recorded once the school has adopted the words of the form.</AppText>;
  return null;
}

type Draft = { agreed_on: Day | null; how: How | null; wording: string | null };

function AgreementForm({ person, today, wordings, onEdited, onSaving, onClose, onSaved }: FormProps & { person: Person; today: Day; wordings: readonly Wording[] }) {
  const [id] = useState(newId);
  // The one on the screen when the form was opened. If it changes meanwhile, the database refuses, and says so.
  const [phone] = useState(person.phone ?? '');
  const form = useDraft((): Draft => ({ agreed_on: null, how: null, wording: null }), { onEdited });
  const { draft, change } = form;
  const [choosing, setChoosing] = useState(false);
  const save = useSave(recordAgreement);
  // With one wording there is nothing to choose, but it is shown, so that it can be held next to the paper.
  const wording = wordings.find(({ version }) => version === (draft.wording ?? (wordings.length === 1 ? wordings[0].version : null)));
  const { agreed_on, how } = draft;
  const lacks = agreed_on === null ? 'Choose the day on the form' : how === null ? 'Choose the form' : wording ? null : 'Choose the words on the form';
  const send = () => {
    if (agreed_on === null || how === null || !wording) return;
    form.send();
    onSaving(true);
    save.mutate([id, person.id, phone, { agreed_on, how, wording: wording.version }], { onSuccess: onSaved, onError: () => onSaving(false) });
  };
  return (
    <>
      <AppText>{`Copy this from the form that ${person.full_name} signed. It has to be for ${phoneText(phone)}.`}</AppText>
      <FormPart title="When did they sign it?">
        <Button kind="plain" label={agreed_on ? fullDate(agreed_on, today) : 'Choose the day'} onPress={() => setChoosing(true)} />
      </FormPart>
      <FormPart title="Which form was it?">
        <Choices choices={FORMS} chosen={how ? [how] : []} onPress={(one) => change({ how: one as How })} />
      </FormPart>
      {wordings.length > 1 && (
        <FormPart title="Which words are on it?">
          <Choices choices={wordings.map(({ version }) => ({ id: version, label: version }))} chosen={wording ? [wording.version] : []} onPress={(version) => change({ wording: version })} />
        </FormPart>
      )}
      {wording && (
        <FormPart title={`The words of “${wording.version}”`}>
          <AppText>{wording.words}</AppText>
        </FormPart>
      )}
      <SaveArea
        label="Save the agreement"
        lacks={lacks}
        edited={form.edited}
        saving={save.isPending}
        problem={save.error && notDone(save.error)}
        onSave={send}
        onCancel={onClose}
      />
      {choosing && (
        <MonthSheet
          title="When did they sign it?"
          chosen={agreed_on}
          opensOn={today}
          until={today}
          onChoose={(day) => {
            change({ agreed_on: day });
            setChoosing(false);
          }}
          onClose={() => setChoosing(false)}
        />
      )}
    </>
  );
}

/** Nothing else is texted before the text that confirms, so one that gave up must not stay that way. */
function TryAgain({ agreement }: { agreement: Agreement }) {
  const again = useSave(confirmAgain);
  return (
    <>
      {again.error && (
        <AppText accessibilityRole="alert" weight="medium">
          {notDone(again.error)}
        </AppText>
      )}
      <Button label={again.isPending ? 'Saving' : 'Send it again'} disabled={again.isPending} onPress={() => again.mutate([agreement.id])} />
    </>
  );
}

/** For a parent who no longer wants texts and says so in person. */
function TakeBack({ agreement, name }: { agreement: Agreement; name: string }) {
  const [asking, setAsking] = useState(false);
  const end = useSave(endAgreement);
  return (
    <>
      {end.error && (
        <AppText accessibilityRole="alert" weight="medium">
          {notDone(end.error)}
        </AppText>
      )}
      <Button kind="plain" label={end.isPending ? 'Saving' : 'Stop the texts'} disabled={end.isPending} onPress={() => setAsking(true)} />
      {asking && (
        <Question
          title={`Stop the texts to ${name}?`}
          message="They get no more texts from now on. To start again, they have to sign a new form."
          yes="Stop the texts"
          no="Keep the agreement"
          onYes={() => {
            setAsking(false);
            end.mutate([agreement.id]);
          }}
          onNo={() => setAsking(false)}
        />
      )}
    </>
  );
}
