import type { ReactNode } from 'react';

import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Header } from '@/components/Header';
import { Loading } from '@/components/Loading';
import { Screen } from '@/components/Screen';
import { AccountButton } from '@/features/auth/components/AccountButton';
import type { Day } from '@/lib/dates';
import { useToday } from '@/lib/useToday';

import { useParentHome, usePullToRefresh } from '../hooks';
import type { Child, ParentHome } from '../types';
import { ChildSwitcher } from './ChildSwitcher';
import { useChosenChild } from './ChosenChild';

export type ChildViewProps = {
  child: Child;
  schoolDays: number[];
  today: Day;
  /** The day to open on, when a message was tapped. */
  openOn: Day | null;
};

type Props = {
  title: string;
  view: (props: ChildViewProps) => ReactNode;
  /** What is about the whole family, above the children. */
  top?: (props: Pick<ChildViewProps, 'today'>) => ReactNode;
};

/** What both parent screens share: the title, the child, and everything that can go wrong first. */
export function ParentScreen({ title, ...views }: Props) {
  const home = useParentHome();
  const { refreshing, refresh } = usePullToRefresh();
  return (
    <Screen aboveTabs onRefresh={refresh} refreshing={refreshing}>
      <Header title={title} after={<AccountButton />} />
      {home.data ? (
        <ChildView home={home.data} {...views} />
      ) : home.isError ? (
        <ErrorState message="Could not load your children. Check the connection and try again." onRetry={() => void home.refetch()} />
      ) : (
        <Loading />
      )}
    </Screen>
  );
}

function ChildView({ home, view: View, top: Top }: { home: ParentHome } & Omit<Props, 'title'>) {
  const today = useToday(home.time_zone);
  const [chosen, choose] = useChosenChild();
  const child = home.children.find(({ id }) => id === chosen.childId) ?? home.children[0];
  if (!child) {
    return <EmptyState title="No child is linked to your login yet." message="Please ask the school." />;
  }
  return (
    <>
      {Top && <Top today={today} />}
      <ChildSwitcher all={home.children} child={child} onChoose={(childId) => choose(childId)} />
      {/* The key makes everything below start again for another child, or when a message is opened. */}
      <View
        key={`${child.id} ${chosen.opened}`}
        child={child}
        schoolDays={home.school_days}
        today={today}
        openOn={child.id === chosen.childId ? chosen.day : null}
      />
    </>
  );
}
