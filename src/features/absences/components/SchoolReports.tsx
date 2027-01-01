import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ErrorState } from '@/components/ErrorState';
import { Sheet } from '@/components/Sheet';
import { STATUS_WORDS } from '@/features/attendance/status';
import { NameRow } from '@/features/recitations/components/StudentRow';
import type { ListedStudent, SchoolClass } from '@/features/students/types';
import type { Day } from '@/lib/dates';
import { colors, spacing } from '@/theme';

import { useDecide, useSchoolReports } from '../hooks';
import { notDone } from '../problems';
import type { SchoolReport } from '../types';
import { daysText, DECISIONS, reportLine } from '../wording';

type Props = { students: ListedStudent[]; classes: SchoolClass[]; today: Day };

/** For an admin: what parents reported. The ones that wait come first. Nothing at all when there are none. */
export function SchoolReports({ students, classes, today }: Props) {
  const reports = useSchoolReports(today);
  const [opened, setOpened] = useState<string | null>(null);
  if (!reports.data) {
    return reports.isError ? <ErrorState message="Could not load what parents reported. Check the connection and try again." onRetry={() => void reports.refetch()} /> : null;
  }
  const found = reports.data.flatMap((report) => {
    const student = students.find(({ id }) => id === report.student_id);
    return student ? [{ report, student }] : [];
  });
  if (found.length === 0) return null;
  const shown = [...found.filter(({ report }) => report.status === 'waiting'), ...found.filter(({ report }) => report.status !== 'waiting')];
  const one = shown.find(({ report }) => report.id === opened);
  return (
    <View style={styles.section}>
      <AppText variant="label" weight="semibold" color={colors.quiet} accessibilityRole="header">
        Reported by parents
      </AppText>
      {shown.map(({ report, student }) => (
        <NameRow key={report.id} name={student.full_name} line={reportLine(report, today)} onPress={() => setOpened(report.id)} />
      ))}
      {one && <Decide {...one} className={classes.find(({ id }) => id === one.student.class_id)?.name} today={today} onClose={() => setOpened(null)} />}
    </View>
  );
}

type DecideProps = { report: SchoolReport; student: ListedStudent; className?: string; today: Day; onClose: () => void };

function Decide({ report, student, className, today, onClose }: DecideProps) {
  const decide = useDecide();
  const send = (to: 'excused' | 'not_excused') => decide.mutate([report.id, report.status, to], { onSuccess: onClose });
  const isToday = report.first_day <= today && today <= report.last_day;
  return (
    <Sheet title={student.full_name} onClose={onClose}>
      {className !== undefined && <AppText color={colors.quiet}>{className}</AppText>}
      <View>
        <AppText weight="medium">{daysText(report, today)}</AppText>
        <AppText>{report.reason}</AppText>
      </View>
      {report.reported_by !== null && <AppText color={colors.quiet}>{`Reported by ${report.reported_by}`}</AppText>}
      {isToday && student.attendance !== null && <AppText>{`Marked as ${STATUS_WORDS[student.attendance].toLowerCase()} today.`}</AppText>}
      {report.status !== 'waiting' && <AppText weight="medium">{`${DECISIONS[report.status]}.`}</AppText>}
      {decide.isError && (
        <AppText accessibilityRole="alert" weight="medium">
          {notDone(decide.error, 'saved')}
        </AppText>
      )}
      {report.status !== 'excused' && <Button label={report.status === 'waiting' ? 'Excused' : 'Change to excused'} disabled={decide.isPending} onPress={() => send('excused')} />}
      {report.status !== 'not_excused' && (
        <Button kind="plain" label={report.status === 'waiting' ? 'Not excused' : 'Change to not excused'} disabled={decide.isPending} onPress={() => send('not_excused')} />
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.s } });
