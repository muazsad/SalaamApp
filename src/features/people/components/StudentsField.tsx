import { type ReactNode, useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { FormPart } from '@/components/FormPart';
import { Sheet } from '@/components/Sheet';
import { TextField } from '@/components/TextField';
import { matches, SEARCH_FROM } from '@/features/recitations/lesson';
import { colors } from '@/theme';

import { hasLeft, studentsToChoose, toggled, withAll } from '../form';
import type { ManagedStudent } from '../types';
import { count, listed } from '../wording';
import { Choices } from './Choices';
import type { ManageProps } from './WithEveryone';

type Props = ManageProps & {
  chosen: string[];
  onChange: (chosen: string[]) => void;
};

/** The children of a parent. There may be many students, so they are chosen on a page of their own. */
export function ChildrenField({ everyone, today, chosen, onChange }: Props) {
  const [choosing, setChoosing] = useState(false);
  const { classes, students } = everyone;
  const names = students.filter(({ id }) => chosen.includes(id)).map(({ full_name }) => full_name);
  const className = (student: ManagedStudent) => classes.find(({ id }) => id === student.class_id)?.name;
  return (
    <FormPart title="Children">
      {names.length > 0 ? <AppText color={colors.thread} weight="medium">{listed(names)}</AppText> : <AppText color={colors.quiet}>None chosen yet.</AppText>}
      <Button kind="plain" label={names.length > 0 ? 'Change the children' : 'Choose the children'} onPress={() => setChoosing(true)} />
      {choosing && (
        <StudentsSheet
          title="Choose the children"
          none="Add the students first, then their parents."
          students={studentsToChoose(students, chosen, today)}
          onClose={() => setChoosing(false)}>
          {(found) => (
            <Choices
              choices={found.map((student) => ({ id: student.id, label: student.full_name, caption: className(student) }))}
              chosen={chosen}
              onPress={(id) => onChange(toggled(chosen, id))}
            />
          )}
        </StudentsSheet>
      )}
    </FormPart>
  );
}

type TakersProps = Props & {
  title: string;
  /** Above the list to choose from. */
  question: string;
  /** What to say under the name of a student. */
  about?: (student: ManagedStudent) => string | undefined;
};

/** Who takes a school class, or is on a schedule: one by one, or a whole class at once. */
export function TakersField({ title, question, about, everyone: { classes, students }, today, chosen, onChange }: TakersProps) {
  const [choosing, setChoosing] = useState(false);
  const here = students.filter((student) => chosen.includes(student.id) && !hasLeft(student, today));
  return (
    <FormPart title={title}>
      {here.length > 0 ? <AppText color={colors.thread} weight="medium">{count(here.length, 'student')}</AppText> : <AppText color={colors.quiet}>None chosen yet.</AppText>}
      <Button kind="plain" label={here.length > 0 ? 'Change the students' : 'Choose the students'} onPress={() => setChoosing(true)} />
      {choosing && (
        <StudentsSheet
          title={question}
          none="Add them under Students first."
          students={studentsToChoose(students, chosen, today)}
          onClose={() => setChoosing(false)}>
          {(found, all) =>
            classes.map(({ id: classId, name }) => {
              const inClass = found.filter(({ class_id }) => class_id === classId);
              if (inClass.length === 0) return null;
              const ids = inClass.map(({ id }) => id);
              return (
                <FormPart key={classId} title={name}>
                  {/* Not while searching, where "all" would mean only those who were found. */}
                  {all && <Button kind="plain" label={ids.every((id) => chosen.includes(id)) ? `Take out all of ${name}` : `Add all of ${name}`} onPress={() => onChange(withAll(chosen, ids))} />}
                  <Choices choices={inClass.map((student) => ({ id: student.id, label: student.full_name, caption: about?.(student) }))} chosen={chosen} onPress={(id) => onChange(toggled(chosen, id))} />
                </FormPart>
              );
            })
          }
        </StudentsSheet>
      )}
    </FormPart>
  );
}

type SheetProps = {
  title: string;
  /** What to do when the school has no students yet. */
  none: string;
  students: ManagedStudent[];
  onClose: () => void;
  /** Gets the students who match the search, and whether that is everyone. */
  children: (found: ManagedStudent[], all: boolean) => ReactNode;
};

function StudentsSheet({ title, none, students, onClose, children }: SheetProps) {
  const [search, setSearch] = useState('');
  const found = students.filter(({ full_name }) => matches(full_name, search));
  return (
    <Sheet title={title} onClose={onClose} footer={<Button label="Done" onPress={onClose} />}>
      {students.length === 0 && <EmptyState title="There are no students yet." message={none} />}
      {students.length >= SEARCH_FROM && (
        <TextField accessibilityLabel="Search for a student" placeholder="Search" value={search} onChangeText={setSearch} autoCorrect={false} />
      )}
      {students.length > 0 && found.length === 0 && <EmptyState title={`Nobody here is called "${search.trim()}".`} />}
      {children(found, search.trim() === '')}
    </Sheet>
  );
}
