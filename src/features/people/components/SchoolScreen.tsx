import { AppText } from '@/components/AppText';
import { BackButton, useGoBack } from '@/components/BackButton';
import { Section } from '@/components/Section';
import { Field } from '@/components/Field';
import { FormPart } from '@/components/FormPart';
import { Header } from '@/components/Header';
import { useLeaveGuard } from '@/components/LeaveGuard';
import { Screen } from '@/components/Screen';
import { Stepper } from '@/components/Stepper';
import { clockText, LAST_QUARTER, quartersOf, timeOf } from '@/lib/times';
import { useDraft } from '@/lib/useDraft';
import { colors } from '@/theme';

import { saveSettings } from '../api';
import { MAX_NAME, missingFromSettings, settingsToSave, toggledDay, WEEKDAYS, zonesToChoose } from '../form';
import { useSave } from '../hooks';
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
  const form = useDraft(() => settings, { tidy: settingsToSave });
  const { draft, change } = form;
  const save = useSave(saveSettings);
  const guard = useLeaveGuard({ edited: form.edited, saving: save.isPending, message: 'What you changed for the school will be lost.', onLeave: () => {} });

  return (
    <Screen>
      <Header title="School" before={<BackButton to={MANAGE} />} />
      <Section>
        <Field label="Name of the school" value={draft.school_name} onChangeText={(school_name) => change({ school_name })} maxLength={MAX_NAME} autoCorrect={false} />
        <FormPart title="School days">
          <Choices
            choices={WEEKDAYS.map(({ day, name }) => ({ id: String(day), label: name }))}
            chosen={draft.school_days.map(String)}
            onPress={(day) => change({ school_days: toggledDay(draft.school_days, Number(day)) })}
          />
        </FormPart>
        <FormPart title="Start of the day">
          <Stepper
            label="The school starts at"
            value={quartersOf(draft.starts_at)}
            say={(quarters) => clockText(timeOf(quarters))}
            min={0}
            max={LAST_QUARTER}
            onChange={(quarters) => quarters !== null && change({ starts_at: timeOf(quarters) })}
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
            choices={zonesToChoose(form.opened.time_zone).map(({ zone, name }) => ({ id: zone, label: name }))}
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
            save.mutate([form.send().changes], {
              onSuccess: () => {
                guard.stop();
                goBack();
              },
            })
          }
        />
      </Section>
      {guard.question}
    </Screen>
  );
}
