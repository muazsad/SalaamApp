import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { BackButton, useGoBack } from '@/components/BackButton';
import { Section } from '@/components/Section';
import { EmptyState } from '@/components/EmptyState';
import { Field } from '@/components/Field';
import { Header } from '@/components/Header';
import { useLeaveGuard } from '@/components/LeaveGuard';
import { Screen } from '@/components/Screen';
import { newId } from '@/lib/newId';
import { useDraft } from '@/lib/useDraft';
import { colors } from '@/theme';

import { saveCourse } from '../api';
import { MAX_NAME, tidyName } from '../form';
import { useSave } from '../hooks';
import type { Course } from '../types';
import { notSaved } from '../wording';
import { SaveArea } from './SaveArea';
import { TakersField } from './StudentsField';
import { type ManageProps, WithEveryone } from './WithEveryone';

const LIST = '/staff/manage/school-classes';

/** The name of a school class, such as Math, and who takes it. Without an id it adds one. */
export function CourseScreen({ courseId }: { courseId?: string }) {
  const title = courseId ? 'School class' : 'Add a school class';
  return (
    <WithEveryone title={title} back={LIST}>
      {(props) => {
        const opened = props.everyone.courses.find(({ id }) => id === courseId) ?? null;
        if (opened || !courseId) return <CourseForm title={title} opened={opened} {...props} />;
        return (
          <Screen>
            <Header title={title} before={<BackButton to={LIST} />} />
            <EmptyState title="This school class is not there any more." />
          </Screen>
        );
      }}
    </WithEveryone>
  );
}

function CourseForm({ title, opened, everyone, today }: ManageProps & { title: string; opened: Course | null }) {
  const goBack = useGoBack(LIST);
  const [id] = useState(() => opened?.id ?? newId());
  const form = useDraft(() => ({ name: opened?.name ?? '', students: opened?.student_ids ?? [] }), {
    tidy: (typed) => ({ ...typed, name: tidyName(typed.name) }),
  });
  const { draft, change } = form;
  const save = useSave(saveCourse);
  const guard = useLeaveGuard({ edited: form.edited, saving: save.isPending, message: 'What you entered for this school class will be lost.', onLeave: () => {} });

  const send = () => {
    const { changes, links } = form.send();
    save.mutate([id, changes.name ?? null, links('students')], {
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
        <Field label="Name of the school class" value={draft.name} onChangeText={(text) => change({ name: text })} maxLength={MAX_NAME} autoCorrect={false} />
        <TakersField title="Students who take it" question="Who takes it?" everyone={everyone} today={today} chosen={draft.students} onChange={(students) => change({ students })} />
        <AppText variant="label" color={colors.quiet}>
          A student who no longer takes it keeps the grades. They show again if the student takes it again.
        </AppText>
        <SaveArea
          label="Save the school class"
          lacks={tidyName(draft.name) === '' ? 'Enter the name of the school class' : null}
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
