import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Question } from '@/components/Question';
import { useStacked } from '@/components/useStacked';
import { newId } from '@/lib/newId';
import type { Day } from '@/lib/dates';
import { spacing } from '@/theme';

import type { GradeInput } from '../api';
import { BOX_NAMES, BOXES, changedBoxes, changesOf, follow, gradeOf, lastBefore, missing, sameDraft, startDraft } from '../form';
import type { GradeChange } from '../hooks';
import type { Course } from '../types';

type Props = {
  studentId: string;
  course: Course;
  today: Day;
  /** Sends a change, and goes on when it got through. Answers false when it did not. */
  send: (change: GradeChange) => Promise<boolean>;
  sending: boolean;
  /** What did not get through, until something else does, and why. */
  failed: GradeChange['do'] | null;
  problem: string | null;
  /** Whether something is entered that is not saved. */
  onEdited: (edited: boolean) => void;
};

/** Today's grade in one school class: three boxes next to each other, and Save right under them, above the keypad. */
export function GradeForm({ studentId, course, today, send, sending, failed, problem, onEdited }: Props) {
  const stacked = useStacked();
  const saved = startDraft(course, today);
  const [opened, setOpened] = useState(saved);
  const [draft, setDraft] = useState(saved);
  const [deleting, setDeleting] = useState<string | null>(null); // the id of the grade that the question is about
  const press = useRef<{ input: GradeInput; saveId: string } | null>(null); // the save that did not get through, for Retry

  // Someone else may save this class while it is open here. A box that was not touched shows what is saved now.
  if (!sending && !sameDraft(opened, saved)) {
    setOpened(saved);
    setDraft(follow(opened, draft, saved));
  }
  const record = gradeOf(course, today);
  const edited = changedBoxes(opened, draft).length > 0;
  const lacks = missing(draft, record !== null);

  useEffect(() => onEdited(edited), [onEdited, edited]);

  const save = () => {
    const input = { studentId, courseId: course.id, changes: changesOf(opened, draft) };
    // The same numbers after a save that failed are the same save, sent again.
    if (press.current === null || JSON.stringify(press.current.input) !== JSON.stringify(input)) press.current = { input, saveId: newId() };
    void send({ do: 'save', ...press.current });
  };
  const canSave = edited && lacks === null && !sending;
  const label = sending ? 'Saving' : !edited && record ? 'Saved' : (lacks ?? (failed === 'save' ? 'Retry' : 'Save'));

  return (
    <View style={styles.form} pointerEvents={sending ? 'none' : 'auto'}>
      <View style={[styles.boxes, !stacked && styles.sideBySide]}>
        {BOXES.map((box) => {
          const last = lastBefore(course, box, today);
          return (
            <View key={box} style={!stacked && styles.box}>
              <Field
                label={BOX_NAMES[box]}
                caption={last === null ? 'None before' : `Last ${last}`}
                value={draft[box]}
                onChangeText={(text) => setDraft({ ...draft, [box]: text })}
                onSubmitEditing={() => canSave && save()}
                keyboardType={box === 'grade' ? 'decimal-pad' : 'number-pad'}
                autoFocus={box === 'grade'}
                selectTextOnFocus
                maxLength={6}
              />
            </View>
          );
        })}
      </View>
      {problem !== null && (failed === 'delete' || edited) && (
        <AppText accessibilityRole="alert" weight="medium">
          {problem}
        </AppText>
      )}
      <Button label={label} disabled={!canSave} onPress={save} />
      {record && <Button kind="plain" label="Delete today's grade" onPress={() => setDeleting(record.id)} />}
      {deleting !== null && (
        <Question
          title="Delete today's grade?"
          message={`For ${course.name}. The grades of earlier days stay.`}
          yes="Delete"
          no="Keep it"
          onYes={() => {
            setDeleting(null);
            void send({ do: 'delete', gradeId: deleting });
          }}
          onNo={() => setDeleting(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.m },
  boxes: { gap: spacing.s },
  sideBySide: { flexDirection: 'row' },
  box: { flex: 1 },
});
