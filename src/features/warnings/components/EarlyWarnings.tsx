import { ErrorState } from '@/components/ErrorState';
import { NoticeList } from '@/features/students/components/NoticeList';

import { useWarnings } from '../hooks';
import { urgentFirst, warningText } from '../wording';

type Props = { students: readonly { id: string; full_name: string }[]; onOpen: (studentId: string) => void };

/** Who is falling behind, and why. For admins only: nobody else's screen may show or ask for it. */
export function EarlyWarnings(props: Props) {
  const warnings = useWarnings();
  if (warnings.data) {
    const notices = urgentFirst(warnings.data).map((one) => ({ studentId: one.student_id, text: warningText(one) }));
    return <NoticeList title="Early warnings" notices={notices} {...props} />;
  }
  if (!warnings.isError) return null;
  return <ErrorState message="Could not load the early warnings. Check the connection and try again." onRetry={() => void warnings.refetch()} />;
}
