import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Section } from '@/components/Section';
import { ErrorState } from '@/components/ErrorState';
import { Field } from '@/components/Field';
import { FormPart } from '@/components/FormPart';
import { MonthSheet } from '@/components/MonthSheet';
import { Question } from '@/components/Question';
import { Sheet } from '@/components/Sheet';
import type { Child } from '@/features/children/types';
import { fullDate } from '@/features/children/days';
import type { Day } from '@/lib/dates';
import { newId } from '@/lib/newId';
import { colors, spacing } from '@/theme';

import { useReportAbsence, useReports, useTakeBack } from '../hooks';
import { notDone } from '../problems';
import type { Report, ReportRow } from '../types';
import { ANSWERS, canTakeBack, daysText, MAX_REASON, missingFromReport, startingOn } from '../wording';

/** The id stays the same when it is sent again. */
type Draft = { id: string; row: ReportRow };

type Props = { child: Pick<Child, 'id' | 'full_name'>; today: Day };

/** For a parent: what is reported for today and later, and the button to report an absence. */
export function ChildsReports({ child, today }: Props) {
  const reports = useReports(child.id, today);
  const fresh = (): Draft => ({ id: newId(), row: { first_day: today, last_day: today, reason: '' } });
  const [draft, setDraft] = useState(fresh); // stays when the form is closed, so that nothing typed is lost
  const [writing, setWriting] = useState(false);
  const write = () => {
    const wasSent = reports.data?.some(({ id }) => id === draft.id); // also when its answer got lost
    if (wasSent || draft.row.first_day < today) setDraft(fresh());
    setWriting(true);
  };
  return (
    <>
      {reports.isError && <ErrorState message="Could not load the reported absences. Check the connection and try again." onRetry={() => void reports.refetch()} />}
      {reports.data && reports.data.length > 0 && (
        <Section title="Reported absences">
          {reports.data.map((report) => (
            <OneReport key={report.id} report={report} today={today} />
          ))}
        </Section>
      )}
      <Button kind="plain" label="Report an absence" onPress={write} />
      {writing && <ReportForm child={child} today={today} draft={draft} onChange={(row) => setDraft({ ...draft, row })} onClose={() => setWriting(false)} />}
    </>
  );
}

function OneReport({ report, today }: { report: Report; today: Day }) {
  const takeBack = useTakeBack();
  const [asking, setAsking] = useState(false);
  const days = daysText(report, today);
  return (
    <View style={styles.report}>
      <View accessible>
        <AppText variant="name">{days}</AppText>
        <AppText>{report.reason}</AppText>
        <AppText color={colors.quiet}>{ANSWERS[report.status]}</AppText>
      </View>
      {takeBack.isError && (
        <AppText accessibilityRole="alert" weight="medium">
          {notDone(takeBack.error, 'taken back')}
        </AppText>
      )}
      {canTakeBack(report, today) && <Button kind="plain" label={takeBack.isPending ? 'Taking it back' : 'Take it back'} disabled={takeBack.isPending} onPress={() => setAsking(true)} />}
      {asking && (
        <Question
          title="Take this report back?"
          message={`${days}: the school expects your child again.`}
          yes="Take it back"
          no="Keep the report"
          onYes={() => {
            setAsking(false);
            takeBack.mutate([report.id]);
          }}
          onNo={() => setAsking(false)}
        />
      )}
    </View>
  );
}

type FormProps = Props & { draft: Draft; onChange: (row: ReportRow) => void; onClose: () => void };

function ReportForm({ child, today, draft: { id, row }, onChange, onClose }: FormProps) {
  const [choosing, setChoosing] = useState<'first' | 'last' | null>(null);
  const report = useReportAbsence();
  const change = (changes: Partial<ReportRow>) => {
    report.reset(); // "Not sent" was about what was there before
    onChange({ ...row, ...changes });
    setChoosing(null);
  };
  const lacks = missingFromReport(row);
  if (choosing !== null) {
    const isFirst = choosing === 'first';
    return (
      <MonthSheet
        title={isFirst ? 'First day of the absence' : 'Last day of the absence'}
        chosen={isFirst ? row.first_day : row.last_day}
        opensOn={today}
        from={isFirst ? today : row.first_day}
        onChoose={(day) => change(isFirst ? startingOn(row, day) : { last_day: day })}
        onClose={() => setChoosing(null)}
      />
    );
  }
  return (
    <Sheet
      title="Report an absence"
      onClose={onClose}
      footer={
        <Button
          label={report.isPending ? 'Sending' : (lacks ?? 'Send to the school')}
          disabled={report.isPending || lacks !== null}
          onPress={() => report.mutate([id, child.id, { ...row, reason: row.reason.trim() }], { onSuccess: onClose })}
        />
      }>
      <AppText variant="name">{child.full_name}</AppText>
      <FormPart title="First day">
        <Button kind="plain" label={fullDate(row.first_day, today)} onPress={() => setChoosing('first')} />
      </FormPart>
      <FormPart title="Last day">
        <Button kind="plain" label={fullDate(row.last_day, today)} onPress={() => setChoosing('last')} />
      </FormPart>
      <Field
        label="Reason"
        value={row.reason}
        onChangeText={(reason) => change({ reason })}
        maxLength={MAX_REASON}
        multiline
        caption="The admins, the teachers of the class and both parents can read this."
      />
      {report.isError && (
        <AppText accessibilityRole="alert" weight="medium">
          {notDone(report.error, 'sent')}
        </AppText>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({ report: { gap: spacing.s } });
