import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BeadList } from '@/components/BeadList';
import { Beads } from '@/components/Beads';
import { Button } from '@/components/Button';
import { Section } from '@/components/Section';
import { FormPart } from '@/components/FormPart';
import { TextField } from '@/components/TextField';
import { Tile } from '@/components/Tile';
import { useStacked } from '@/components/useStacked';
import { ALL_JUZ, JuzPicker } from '@/features/recitations/components/JuzPicker';
import type { SurahOrder } from '@/features/recitations/next';
import { useDraft } from '@/lib/useDraft';
import { colors, spacing } from '@/theme';

import {
  finishBeforeText,
  mayBeFinished,
  missingFromSetup,
  orderText,
  PRINTS,
  type SetupToSave,
  setupToSave,
  startSetup,
  tidySetup,
  withAllBefore,
  withCurrent,
  withFinished,
} from '../setup';
import type { Setup } from '../types';

const WHERE = 'On the cover or the first page';
const ORDERS: SurahOrder[] = ['forward', 'backward'];

type Props = {
  name: string;
  /** Null for a new student. */
  setup: Setup | null;
  finished: readonly number[];
  sending: boolean;
  failed: boolean;
  onEdited: (edited: boolean) => void;
  onSave: (toSave: SetupToSave) => void;
  /** Null for a new student, whose set-up is asked for until there is one. */
  onCancel: (() => void) | null;
};

/** The student's print, where they are, and what they have finished. */
export function SetupForm({ name, setup, finished, sending, failed, onEdited, onSave, onCancel }: Props) {
  const { opened, draft, edited, change, send } = useDraft(() => startSetup(setup, finished), { tidy: tidySetup, onEdited });
  const lacks = missingFromSetup(draft);
  const before = finishBeforeText(draft);
  const stacked = useStacked(); // then a hint in the field would be cut off

  return (
    <Section title={setup ? 'Change the set-up' : `Set up ${name} first`}>
      <View style={styles.form} pointerEvents={sending ? 'none' : 'auto'}>
        <FormPart title="Lines on a page of the student's mushaf">
          <Beads
            even
            most={PRINTS.length}
            beads={PRINTS.map((lines) => ({
              key: lines,
              label: String(lines),
              accessibilityLabel: `${lines} lines`,
              selected: draft.print === lines,
              onPress: () => change({ print: lines }),
            }))}
          />
          <Tile label="Another print" accessibilityLabel="Another print" selected={draft.print === 'other'} onPress={() => change({ print: 'other' })} />
        </FormPart>
        <FormPart title="Publisher, if you know it">
          <TextField
            accessibilityLabel="Publisher, if you know it"
            placeholder={stacked ? undefined : WHERE}
            value={draft.publisher}
            onChangeText={(publisher) => change({ publisher })}
            maxLength={100}
            autoCorrect={false}
          />
          {stacked && (
            <AppText variant="label" color={colors.quiet}>
              {WHERE}
            </AppText>
          )}
        </FormPart>
        <FormPart title="Order of the surahs">
          <BeadList choices={ORDERS.map((order) => ({ key: order, label: orderText(order), selected: draft.order === order, onPress: () => change({ order }) }))} />
        </FormPart>
        <FormPart title="Current juz">
          <JuzPicker say={(juz) => `Current juz ${juz}`} choices={ALL_JUZ} chosen={draft.current} onChoose={(juz) => change(withCurrent(draft, juz))} />
        </FormPart>
        <FormPart title="Finished juz">
          {before !== null && <Button kind="plain" label={before} onPress={() => change(withAllBefore(draft))} />}
          <JuzPicker
            say={(juz) => `Finished juz ${juz}`}
            choices={ALL_JUZ}
            chosen={draft.finished}
            canChoose={(juz) => mayBeFinished(draft, juz)}
            onChoose={(juz) => change(withFinished(draft, juz))}
          />
        </FormPart>
      </View>
      {failed && (
        <AppText accessibilityRole="alert" weight="medium">
          Not saved. Check the connection and try again.
        </AppText>
      )}
      <Button
        label={sending ? 'Saving' : (lacks ?? (failed ? 'Retry' : 'Save the set-up'))}
        disabled={sending || lacks !== null || !edited}
        onPress={() => onSave(setupToSave(opened, draft, send()))}
      />
      {onCancel && <Button kind="plain" label="Cancel" disabled={sending} onPress={onCancel} />}
    </Section>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.xl },
});
