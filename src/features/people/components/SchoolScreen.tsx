import { AppText } from '@/components/AppText';
import { BackButton, useGoBack } from '@/components/BackButton';
import { Card } from '@/components/Card';
import { Field } from '@/components/Field';
import { FormPart } from '@/components/FormPart';
import { Header } from '@/components/Header';
import { useLeaveGuard } from '@/components/LeaveGuard';
import { Screen } from '@/components/Screen';
import { Stepper } from '@/components/Stepper';
import { changesIn } from '@/lib/changes';
import { colors } from '@/theme';

import { saveSettings } from '../api';
import { clockText, LAST_QUARTER, MAX_NAME, missingFromSettings, quartersOf, settingsToSave, timeOf, WEEKDAYS, zonesToChoose } from '../form';
import { useDraft, useSave } from '../hooks';
import type { Settings } from '../types';
import { notSaved } from '../wording';
import { Choices } from './Choices';
import { SaveArea } from './SaveArea';
import { WithEveryone } from './WithEveryone';

const MANAGE = '/staff/manage';

export function SchoolScreen() {
  return (
    <WithEveryone title="School" back={MANAGE}>
      {({ everyone }) => <SchoolForm settings={everyone.settings} />}
    </WithEveryone>
  );
}

function SchoolForm({ settings }: { settings: Settings }) {
  const goBack = useGoBack(MANAGE);
  const form = useDraft(() => settings);
  const { draft, change } = form;
  const save = useSave(saveSettings);
  const guard = useLeaveGuard({ edited: form.edited, saving: save.isPending, message: 'What you changed for the school will be lost.', onLeave: () => {} });
  const toggleDay = (day: number) =>
    change({ school_days: draft.school_days.includes(day) ? draft.school_days.filter((one) => one !== day) : [...draft.school_days, day] });

  return (
    <Screen>
      <Header title="School" before={<BackButton to={MANAGE} />} />
      <Card>
        <Field label="Name of the school" value={draft.school_name} onChangeText={(school_name) => change({ school_name })} maxLength={MAX_NAME} autoCorrect={false} />
        <FormPart title="School days">
          <Choices
            choices={WEEKDAYS.map(({ day, name }) => ({ id: String(day), label: name }))}
            chosen={draft.school_days.map(String)}
            onPress={(id) => toggleDay(Number(id))}
          />
        </FormPart>
        <FormPart title="Messages to parents">
          <Stepper
            label="The day's record goes out at"
            value={quartersOf(draft.daily_message_at)}
            say={(quarters) => clockText(timeOf(quarters))}
            min={0}
            max={LAST_QUARTER}
            onChange={(quarters) => quarters !== null && change({ daily_message_at: timeOf(quarters) })}
          />
          <Stepper
            label="Minutes before parents are told of an absence"
            value={draft.absence_alert_minutes}
            min={2}
            max={240}
            keypad
            onChange={(minutes) => minutes !== null && change({ absence_alert_minutes: minutes })}
          />
          <AppText variant="label" color={colors.quiet}>
            Admins are told of an absence first. A new wait counts for students marked absent from now on.
          </AppText>
        </FormPart>
        <FormPart title="Estimated finish">
          <Stepper
            label="Study days in a year"
            value={draft.study_days_per_year}
            min={1}
            max={366}
            keypad
            onChange={(days) => days !== null && change({ study_days_per_year: days })}
          />
        </FormPart>
        <FormPart title="Time zone">
          <Choices
            choices={zonesToChoose(settings.time_zone).map(({ zone, name }) => ({ id: zone, label: name }))}
            chosen={[draft.time_zone]}
            onPress={(time_zone) => change({ time_zone })}
          />
        </FormPart>
        <SaveArea
          label="Save the settings"
          lacks={missingFromSettings(draft)}
          edited={form.edited}
          saving={save.isPending}
          problem={save.error && notSaved(save.error)}
          onSave={() =>
            save.mutate([changesIn(form.opened, settingsToSave(draft))], {
              onSuccess: () => {
                guard.stop();
                goBack();
              },
            })
          }
        />
      </Card>
      {guard.question}
    </Screen>
  );
}
