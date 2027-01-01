import { useRouter } from 'expo-router';

import { AppText } from '@/components/AppText';
import { Section } from '@/components/Section';
import { BackButton } from '@/components/BackButton';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Header } from '@/components/Header';
import { Screen } from '@/components/Screen';
import { NameRow } from '@/features/recitations/components/StudentRow';
import { colors } from '@/theme';

import { sortBreaks } from '../form';
import { useRefreshEveryone } from '../hooks';
import { breakText } from '../wording';
import { LoadProblem, type ManageProps, WithEveryone } from './WithEveryone';

const MANAGE = '/staff/manage';

/** The holidays, which early warnings leave out. */
export function BreaksScreen() {
  return (
    <WithEveryone title="School breaks" back={MANAGE}>
      {(props) => <Breaks {...props} />}
    </WithEveryone>
  );
}

function Breaks({ everyone, today }: ManageProps) {
  const router = useRouter();
  const { refreshing, onRefresh } = useRefreshEveryone();
  const { coming, over } = sortBreaks(everyone.breaks, today);
  const sections = [
    { title: 'Now and later', breaks: coming },
    { title: 'Over', breaks: over },
  ];
  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing}>
      <Header title="School breaks" before={<BackButton to={MANAGE} />} />
      <LoadProblem />
      <AppText color={colors.quiet}>Early warnings about students do not count the days of a break.</AppText>
      <Button label="Add a break" onPress={() => router.push('/staff/manage/breaks/new')} />
      {everyone.breaks.length === 0 && <EmptyState title="There are no breaks yet." message="Add the holidays, such as spring break." />}
      {sections.map(
        ({ title, breaks }) =>
          breaks.length > 0 && (
            <Section key={title} rows title={title}>
              {breaks.map((one) => (
                <NameRow
                  key={one.id}
                  name={one.name}
                  line={breakText(one, today)}
                  onPress={() => router.push({ pathname: '/staff/manage/breaks/[breakId]', params: { breakId: one.id } })}
                />
              ))}
            </Section>
          ),
      )}
    </Screen>
  );
}
