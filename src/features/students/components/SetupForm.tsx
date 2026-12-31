import { type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Grid } from '@/components/Grid';
import { TextField } from '@/components/TextField';
import { Tile } from '@/components/Tile';
import { ALL_JUZ, JuzPicker } from '@/features/recitations/components/JuzPicker';
import type { SurahOrder } from '@/features/recitations/next';
import { colors, spacing } from '@/theme';

import {
  finishBeforeText,
  isSetupChanged,
  mayBeFinished,
  missingFromSetup,
  orderText,
  PRINTS,
  type SetupDraft,
  type SetupToSave,
  setupToSave,
  startSetup,
  withAllBefore,
  withCurrent,
  withFinished,
} from '../setup';
import type { Setup } from '../types';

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
  const [opened] = useState(() => startSetup(setup, finished));
  const [draft, setDraft] = useState(opened);
  const change = (changed: SetupDraft) => {
    setDraft(changed);
    onEdited(isSetupChanged(opened, changed));
  };
  const lacks = missingFromSetup(draft);
  const toSave = setupToSave(opened, draft);
  const before = finishBeforeText(draft);

  return (
    <Card title={setup ? 'Change the set-up' : `Set up ${name} first`}>
      <View style={styles.form} pointerEvents={sending ? 'none' : 'auto'}>
        <Part title="Lines on a page of the student's mushaf">
          <Grid cell={48} most={PRINTS.length} even>
            {PRINTS.map((lines) => (
              <Tile
                key={lines}
                label={String(lines)}
                accessibilityLabel={`${lines} lines`}
                selected={draft.print === lines}
                onPress={() => change({ ...draft, print: lines })}
              />
            ))}
          </Grid>
          <Tile label="Another print" accessibilityLabel="Another print" selected={draft.print === 'other'} onPress={() => change({ ...draft, print: 'other' })} />
        </Part>
        <Part title="Publisher, if you know it">
          <TextField
            accessibilityLabel="Publisher, if you know it"
            placeholder="On the cover or the first page"
            value={draft.publisher}
            onChangeText={(publisher) => change({ ...draft, publisher })}
            maxLength={100}
            autoCorrect={false}
          />
        </Part>
        <Part title="Order of the surahs">
          <View style={styles.orders}>
            {ORDERS.map((order) => (
              <Tile key={order} label={orderText(order)} accessibilityLabel={orderText(order)} selected={draft.order === order} onPress={() => change({ ...draft, order })} />
            ))}
          </View>
        </Part>
        <Part title="Current juz">
          <JuzPicker say={(juz) => `Current juz ${juz}`} choices={ALL_JUZ} chosen={draft.current} onChoose={(juz) => change(withCurrent(draft, juz))} />
        </Part>
        <Part title="Finished juz">
          {before !== null && <Button kind="plain" label={before} onPress={() => change(withAllBefore(draft))} />}
          <JuzPicker
            say={(juz) => `Finished juz ${juz}`}
            choices={ALL_JUZ}
            chosen={draft.finished}
            canChoose={(juz) => mayBeFinished(draft, juz)}
            onChoose={(juz) => change(withFinished(draft, juz))}
          />
        </Part>
      </View>
      {failed && (
        <AppText accessibilityRole="alert" weight="medium">
          Not saved. Check the connection and try again.
        </AppText>
      )}
      <Button
        label={sending ? 'Saving' : (lacks ?? (failed ? 'Retry' : 'Save the set-up'))}
        disabled={sending || toSave === null || !isSetupChanged(opened, draft)}
        onPress={() => toSave && onSave(toSave)}
      />
      {onCancel && <Button kind="plain" label="Cancel" disabled={sending} onPress={onCancel} />}
    </Card>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.part}>
      <AppText variant="control" weight="semibold" color={colors.quiet}>
        {title}
      </AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.xl },
  part: { gap: spacing.s },
  orders: { gap: spacing.s },
});
