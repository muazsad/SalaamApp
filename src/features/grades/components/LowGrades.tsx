import { ErrorState } from '@/components/ErrorState';
import { NoticeList } from '@/features/students/components/NoticeList';

import { useLowGrades } from '../hooks';
import { byStudent } from '../wording';

type Props = { students: readonly { id: string; full_name: string }[]; onOpen: (studentId: string) => void };

/** Whose last grade in a school class is under 70. For admins only: nobody else's screen may show or ask for it. */
export function LowGrades(props: Props) {
  const low = useLowGrades();
  if (low.data) return <NoticeList title="Grades under 70" notices={byStudent(low.data)} {...props} />;
  if (!low.isError) return null;
  return <ErrorState message="Could not load the grades under 70. Check the connection and try again." onRetry={() => void low.refetch()} />;
}
