import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BackButton } from '@/components/BackButton';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Header } from '@/components/Header';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { useStacked } from '@/components/useStacked';
import { NameRow } from '@/features/recitations/components/StudentRow';
import { matches } from '@/features/recitations/lesson';
import { colors, spacing } from '@/theme';

import { useRefreshEveryone } from '../hooks';
import { messagesText, roleText } from '../wording';
import { LoadProblem, type ManageProps, WithEveryone } from './WithEveryone';

const MANAGE = '/staff/manage';

export function PeopleScreen() {
  return (
    <WithEveryone title="People" back={MANAGE}>
      {(props) => <People {...props} />}
    </WithEveryone>
  );
}

function People({ everyone: { people, students } }: ManageProps) {
  const router = useRouter();
  const stacked = useStacked();
  const [search, setSearch] = useState('');
  const { refreshing, onRefresh } = useRefreshEveryone();
  const found = people.filter(({ full_name, staff }) => matches(`${full_name} ${staff?.display_name ?? ''}`, search));
  const sections = [
    { title: 'Staff', people: found.filter(({ staff }) => staff !== null) },
    { title: 'Parents', people: found.filter(({ staff }) => staff === null) },
  ].filter((section) => section.people.length > 0);
  const add = (role: 'teacher' | 'parent') => () => router.push({ pathname: '/staff/manage/people/new', params: { role } });

  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing}>
      <Header title="People" before={<BackButton to={MANAGE} />} />
      <LoadProblem />
      <View style={[styles.buttons, !stacked && styles.sideBySide]}>
        <View style={!stacked && styles.half}>
          <Button label="Add a parent" onPress={add('parent')} />
        </View>
        <View style={!stacked && styles.half}>
          <Button label="Add a teacher" onPress={add('teacher')} />
        </View>
      </View>
      <TextField accessibilityLabel="Search for a person" placeholder="Search" value={search} onChangeText={setSearch} autoCorrect={false} />
      {found.length === 0 && <EmptyState title={`Nobody here is called "${search.trim()}".`} />}
      {sections.map((section) => (
        <View key={section.title} style={styles.section}>
          <AppText variant="label" weight="semibold" color={colors.quiet} accessibilityRole="header">
            {`${section.title} (${section.people.length})`}
          </AppText>
          {section.people.map((person) => (
            <NameRow
              key={person.id}
              name={person.full_name}
              line={`${roleText(person, students)}. ${messagesText(person)}`}
              onPress={() => router.push({ pathname: '/staff/manage/people/[personId]', params: { personId: person.id } })}
            />
          ))}
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  buttons: { gap: spacing.s },
  sideBySide: { flexDirection: 'row' },
  half: { flex: 1 },
  section: { gap: spacing.s },
});
