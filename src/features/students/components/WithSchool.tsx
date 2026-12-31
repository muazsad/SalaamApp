import type { ReactNode } from 'react';

import { ErrorState } from '@/components/ErrorState';
import { Header } from '@/components/Header';
import { Loading } from '@/components/Loading';
import { Screen } from '@/components/Screen';
import type { Day } from '@/lib/dates';
import { useToday } from '@/lib/useToday';

import { useSchool } from '../hooks';
import type { School } from '../types';

export type SchoolProps = { school: School; today: Day };

type Props = {
  title: string;
  /** What stands in the header on either side of the title while the school loads. */
  before?: ReactNode;
  after?: ReactNode;
  aboveTabs?: boolean;
  children: (props: SchoolProps) => ReactNode;
};

/** Loads what every staff screen needs first: the classes of this teacher, and what day it is there. */
export function WithSchool({ title, before, after, aboveTabs, children }: Props) {
  const school = useSchool();
  if (school.data) return <Ready school={school.data}>{children}</Ready>;
  return (
    <Screen aboveTabs={aboveTabs}>
      <Header title={title} before={before} after={after} />
      {school.isError ? (
        <ErrorState message="Could not load your classes. Check the connection and try again." onRetry={() => void school.refetch()} />
      ) : (
        <Loading />
      )}
    </Screen>
  );
}

function Ready({ school, children }: { school: School; children: Props['children'] }) {
  const today = useToday(school.time_zone);
  return children({ school, today });
}
