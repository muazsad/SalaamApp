import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { BackButton, useGoBack } from '@/components/BackButton';
import { Section } from '@/components/Section';
import { EmptyState } from '@/components/EmptyState';
import { Field } from '@/components/Field';
import { FormPart } from '@/components/FormPart';
import { Header } from '@/components/Header';
import { useLeaveGuard } from '@/components/LeaveGuard';
import { Screen } from '@/components/Screen';
import { newId } from '@/lib/newId';
import { useDraft } from '@/lib/useDraft';
import { colors } from '@/theme';

import { saveClass } from '../api';
import { MAX_NAME, teachersToChoose, tidyName, toggled } from '../form';
import { useSave } from '../hooks';
import type { Everyone, ManagedClass } from '../types';
import { notSaved } from '../wording';
import { Choices } from './Choices';
import { SaveArea } from './SaveArea';
import { WithEveryone } from './WithEveryone';

const LIST = '/staff/manage/classes';

/** The name and the teachers of a class. Without an id it adds one. */
export function ClassScreen({ classId }: { classId?: string }) {
  const title = classId ? 'Class' : 'Add a class';
  return (
    <WithEveryone title={title} back={LIST}>
      {({ everyone }) => {
        const opened = everyone.classes.find(({ id }) => id === classId) ?? null;
        if (opened || !classId) return <ClassForm title={title} opened={opened} everyone={everyone} />;
        return (
          <Screen>
            <Header title={title} before={<BackButton to={LIST} />} />
            <EmptyState title="This class is not there any more." />
          </Screen>
        );
      }}
    </WithEveryone>
  );
}

function ClassForm({ title, opened, everyone: { people } }: { title: string; opened: ManagedClass | null; everyone: Everyone }) {
  const goBack = useGoBack(LIST);
  const [id] = useState(() => opened?.id ?? newId());
  const form = useDraft(
    () => ({ name: opened?.name ?? '', teachers: people.filter(({ staff }) => staff?.class_ids.includes(id)).map((one) => one.id) }),
    { tidy: (typed) => ({ ...typed, name: tidyName(typed.name) }) },
  );
  const { draft, change } = form;
  const save = useSave(saveClass);
  const guard = useLeaveGuard({ edited: form.edited, saving: save.isPending, message: 'What you entered for this class will be lost.', onLeave: () => {} });
  const teachers = teachersToChoose(people, form.opened.teachers);

  const send = () => {
    const { changes, links } = form.send();
    save.mutate([id, changes.name ?? null, links('teachers')], {
      onSuccess: () => {
        guard.stop();
        goBack();
      },
    });
  };
  return (
    <Screen>
      <Header title={title} before={<BackButton to={LIST} />} />
      <Section>
        <Field label="Name of the class" value={draft.name} onChangeText={(text) => change({ name: text })} maxLength={MAX_NAME} autoCorrect={false} />
        <FormPart title="Teachers">
          <AppText variant="label" color={colors.quiet}>
            Each teacher sees and records the whole class. Add a second one to cover for an absent teacher.
          </AppText>
          {teachers.length === 0 && <AppText>There are no teachers yet. You can add one under People, and choose this class there.</AppText>}
          <Choices
            choices={teachers.map((teacher) => ({
              id: teacher.id,
              label: teacher.staff?.display_name ?? teacher.full_name,
              caption: teacher.staff?.is_active ? teacher.full_name : `${teacher.full_name}, not active`,
            }))}
            chosen={draft.teachers}
            onPress={(teacherId) => change({ teachers: toggled(draft.teachers, teacherId) })}
          />
        </FormPart>
        <SaveArea
          label="Save the class"
          lacks={tidyName(draft.name) === '' ? 'Enter the name of the class' : null}
          edited={form.edited}
          saving={save.isPending}
          problem={save.error && notSaved(save.error)}
          onSave={send}
        />
      </Section>
      {guard.question}
    </Screen>
  );
}
