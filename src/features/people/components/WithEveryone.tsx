import type { Href } from 'expo-router';
import type { ReactNode } from 'react';

import { BackButton } from '@/components/BackButton';
import { ErrorState } from '@/components/ErrorState';
import { Header } from '@/components/Header';
import { Loading } from '@/components/Loading';
import { Screen } from '@/components/Screen';
import type { Day } from '@/lib/dates';
import { useToday } from '@/lib/useToday';

import { useEveryone, useEveryoneLoading } from '../hooks';
import type { Everyone } from '../types';

export type ManageProps = { everyone: Everyone; today: Day };

type Props = { title: string; back: Href; children: (props: ManageProps) => ReactNode };

/** Loads the whole school, which every Manage screen works with. */
export function WithEveryone({ title, back, children }: Props) {
  const { data, isError } = useEveryone();
  if (data) return <Ready everyone={data}>{children}</Ready>;
  return (
    <Screen>
      <Header title={title} before={<BackButton to={back} />} />
      <LoadProblem />
      {!isError && <Loading />}
    </Screen>
  );
}

/** Also for a page that already shows the school, when loading it again did not work. */
export function LoadProblem() {
  const { isError, refetch } = useEveryoneLoading();
  return isError && <ErrorState message="Could not load the school. Check the connection and try again." onRetry={() => void refetch()} />;
}

function Ready({ everyone, children }: { everyone: Everyone; children: Props['children'] }) {
  const today = useToday(everyone.settings.time_zone);
  return children({ everyone, today });
}
