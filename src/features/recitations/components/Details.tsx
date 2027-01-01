import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View, type TextInput } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Section } from '@/components/Section';
import { Icon } from '@/components/Icon';
import { Sheet } from '@/components/Sheet';
import { Stepper } from '@/components/Stepper';
import { TextField } from '@/components/TextField';
import { colors, corners, spacing, touch } from '@/theme';

import { edit, MAX_MISTAKES, MAX_NOTE, whatNextText, type Draft, type WhatNext } from '../form';

type RowProps = { next: WhatNext; draft: Draft; open: boolean; onPress: () => void };

/** One closed row, which still shows what is next. */
export function DetailsRow({ next, draft, open, onPress }: RowProps) {
  const extras = [draft.mistakes !== null && `${draft.mistakes} counted`, draft.note.trim() !== '' && 'note'].filter(Boolean).join(', ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.rowText}>
        <AppText variant="control" weight="semibold" color={colors.thread}>
          {extras === '' ? 'Details' : `Details: ${extras}`}
        </AppText>
        <AppText variant="label" color={colors.quiet}>
          {`Next: ${whatNextText(next)}`}
        </AppText>
      </View>
      <Icon name={open ? 'down' : 'up'} color={colors.thread} />
    </Pressable>
  );
}

type PanelProps = { next: WhatNext; draft: Draft; onChange: (draft: Draft) => void; onChangeNext: () => void };

/** The mistake counter, the note to parents and what is next. */
export function DetailsPanel({ next, draft, onChange, onChangeNext }: PanelProps) {
  const [writing, setWriting] = useState(false);
  const { mistakes, note } = draft;
  return (
    <Section>
      <Stepper
        label="Mistakes (parents never see this)"
        value={mistakes}
        onChange={(value) => onChange(edit(draft, { mistakes: value }))}
        min={0}
        max={MAX_MISTAKES}
        emptyText="Not counted"
        widePlus
      />
      {mistakes !== null && <Button kind="plain" label="Clear the count" onPress={() => onChange(edit(draft, { mistakes: null }))} />}
      <View style={styles.part}>
        <AppText variant="label" color={colors.quiet}>
          Note to parents
        </AppText>
        {note !== '' && <AppText color={colors.thread}>{note}</AppText>}
        <Button kind="plain" label={note === '' ? 'Write a note' : 'Change the note'} onPress={() => setWriting(true)} />
      </View>
      <View style={styles.part}>
        <AppText variant="label" color={colors.quiet}>
          Next
        </AppText>
        <AppText>{whatNextText(next)}</AppText>
        {next.state !== 'past' && next.state !== 'later' && (
          <Button kind="plain" label={next.state === 'nothing' ? 'Book another test' : 'Change what is next'} onPress={onChangeNext} />
        )}
      </View>
      {writing && (
        <NoteSheet
          note={note}
          onClose={(written) => {
            onChange(edit(draft, { note: written }));
            setWriting(false);
          }}
        />
      )}
    </Section>
  );
}

/** Closing it any way keeps what was written. */
function NoteSheet({ note, onClose }: { note: string; onClose: (note: string) => void }) {
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  const [text, setText] = useState(note);
  const close = () => onClose(text.trim());
  return (
    <Sheet title="Note to parents" onClose={close} onShow={() => field.current?.focus()}>
      <TextField
        ref={field}
        accessibilityLabel="Note to parents"
        value={text}
        onChangeText={setText}
        maxLength={MAX_NOTE}
        multiline
        style={styles.note}
      />
      <AppText variant="label" color={colors.quiet}>
        {`${MAX_NOTE - text.length} characters left`}
      </AppText>
      <Button label="Done" onPress={close} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: touch.target,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    paddingHorizontal: spacing.m,
    paddingVertical: spacing.xs,
    borderRadius: corners.round,
    borderWidth: 1,
    borderColor: colors.thread,
    backgroundColor: colors.paper,
  },
  rowText: { flex: 1 },
  part: { gap: spacing.s },
  note: { minHeight: touch.target * 2, textAlignVertical: 'top' },
  pressed: { opacity: 0.7 },
});
