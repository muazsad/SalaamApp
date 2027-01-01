import { AppText } from '@/components/AppText';
import { Field } from '@/components/Field';
import { FormPart } from '@/components/FormPart';
import { colors } from '@/theme';

import { MAX_NAME, type TeachingDraft, toggled } from '../form';
import type { ManagedClass } from '../types';
import { Choices } from './Choices';

type Props = {
  draft: TeachingDraft;
  onChange: (changes: Partial<TeachingDraft>) => void;
  classes: ManagedClass[];
  /** Admins cannot take these away from themselves by accident. */
  isMe?: boolean;
};

/** What makes someone a teacher: the name parents see, the classes, and whether they are an admin too. */
export function TeachingFields({ draft, onChange, classes, isMe = false }: Props) {
  return (
    <>
      <Field
        label="Name that parents see"
        value={draft.display_name}
        onChangeText={(display_name) => onChange({ display_name })}
        maxLength={MAX_NAME}
        autoCorrect={false}
      />
      <AppText variant="label" color={colors.quiet}>
        Such as Ustadh Kareem.
      </AppText>
      <FormPart title="Classes">
        {classes.length === 0 && <AppText>There are no classes yet. You can add one under Classes, and choose the teacher there.</AppText>}
        <Choices
          choices={classes.map(({ id, name }) => ({ id, label: name }))}
          chosen={draft.class_ids}
          onPress={(id) => onChange({ class_ids: toggled(draft.class_ids, id) })}
        />
      </FormPart>
      {!isMe && (
        <FormPart title="Admin">
          <Choices
            choices={[
              { id: 'no', label: 'Teacher only' },
              { id: 'yes', label: 'Admin too', caption: 'Sees every class, adds people, and changes the school' },
            ]}
            chosen={[draft.is_admin ? 'yes' : 'no']}
            onPress={(id) => onChange({ is_admin: id === 'yes' })}
          />
        </FormPart>
      )}
    </>
  );
}

/** Someone who stops teaching is signed out on every phone at once, and their name stays on the notes they wrote. */
export function ActiveChoice({ draft, onChange }: Pick<Props, 'draft' | 'onChange'>) {
  return (
    <FormPart title="Works at the school now">
      <Choices
        choices={[
          { id: 'yes', label: 'Yes' },
          { id: 'no', label: 'No', caption: 'Signs them out, and closes the staff view for them' },
        ]}
        chosen={[draft.is_active ? 'yes' : 'no']}
        onPress={(id) => onChange({ is_active: id === 'yes' })}
      />
      <AppText variant="label" color={colors.quiet}>
        Parents still see this name under the notes from earlier days.
      </AppText>
    </FormPart>
  );
}
