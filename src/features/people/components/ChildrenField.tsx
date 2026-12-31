import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { FormPart } from '@/components/FormPart';
import { Sheet } from '@/components/Sheet';
import { TextField } from '@/components/TextField';
import { matches, SEARCH_FROM } from '@/features/recitations/lesson';
import { colors } from '@/theme';

import { childrenToChoose, toggled } from '../form';
import type { ManagedStudent } from '../types';
import { listed } from '../wording';
import { Choices } from './Choices';
import type { ManageProps } from './WithEveryone';

type Props = ManageProps & {
  chosen: string[];
  onChange: (chosen: string[]) => void;
};

/** The children of a parent. There may be many students, so they are chosen on a page of their own. */
export function ChildrenField({ everyone: { classes, students }, today, chosen, onChange }: Props) {
  const [choosing, setChoosing] = useState(false);
  const [search, setSearch] = useState('');
  const names = students.filter(({ id }) => chosen.includes(id)).map(({ full_name }) => full_name);
  const choices = childrenToChoose(students, chosen, today);
  const found = choices.filter(({ full_name }) => matches(full_name, search));
  const className = (student: ManagedStudent) => classes.find(({ id }) => id === student.class_id)?.name;
  const close = () => {
    setChoosing(false);
    setSearch('');
  };
  return (
    <FormPart title="Children">
      {names.length > 0 ? <AppText color={colors.pen} weight="medium">{listed(names)}</AppText> : <AppText color={colors.quiet}>None chosen yet.</AppText>}
      <Button kind="plain" label={names.length > 0 ? 'Change the children' : 'Choose the children'} onPress={() => setChoosing(true)} />
      {choosing && (
        <Sheet title="Choose the children" onClose={close} footer={<Button label="Done" onPress={close} />}>
          {choices.length === 0 && <EmptyState title="There are no students yet." message="Add the students first, then their parents." />}
          {choices.length >= SEARCH_FROM && (
            <TextField accessibilityLabel="Search for a student" placeholder="Search" value={search} onChangeText={setSearch} autoCorrect={false} />
          )}
          {choices.length > 0 && found.length === 0 && <EmptyState title={`Nobody here is called "${search.trim()}".`} />}
          <Choices
            choices={found.map((student) => ({ id: student.id, label: student.full_name, caption: className(student) }))}
            chosen={chosen}
            onPress={(id) => onChange(toggled(chosen, id))}
          />
        </Sheet>
      )}
    </FormPart>
  );
}
