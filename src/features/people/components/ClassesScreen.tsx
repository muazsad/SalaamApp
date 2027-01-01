import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { BackButton } from '@/components/BackButton';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Header } from '@/components/Header';
import { Screen } from '@/components/Screen';
import { NameRow } from '@/features/recitations/components/StudentRow';

import { useRefreshEveryone } from '../hooks';
import { classText } from '../wording';
import { LoadProblem, type ManageProps, WithEveryone } from './WithEveryone';

const MANAGE = '/staff/manage';

export function ClassesScreen() {
  return (
    <WithEveryone title="Classes" back={MANAGE}>
      {(props) => <Classes {...props} />}
    </WithEveryone>
  );
}

function Classes({ everyone, today }: ManageProps) {
  const router = useRouter();
  const { refreshing, onRefresh } = useRefreshEveryone();
  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing}>
      <Header title="Classes" before={<BackButton to={MANAGE} />} />
      <LoadProblem />
      <Button label="Add a class" onPress={() => router.push('/staff/manage/classes/new')} />
      {everyone.classes.length === 0 && <EmptyState title="There are no classes yet." />}
      <View>
        {everyone.classes.map(({ id, name }) => (
          <NameRow
            key={id}
            name={name}
            line={classText(id, everyone, today)}
            onPress={() => router.push({ pathname: '/staff/manage/classes/[classId]', params: { classId: id } })}
          />
        ))}
      </View>
    </Screen>
  );
}
