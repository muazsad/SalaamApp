import { type Href, useRouter } from 'expo-router';
import { View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Header } from '@/components/Header';
import { Loading } from '@/components/Loading';
import { Screen } from '@/components/Screen';
import { AccountButton } from '@/features/auth/components/AccountButton';
import { fullDate } from '@/features/children/days';
import { NameRow } from '@/features/recitations/components/StudentRow';
import { useToday } from '@/lib/useToday';

import { hasLeft } from '../form';
import { useEveryone, useRefreshEveryone } from '../hooks';
import type { Everyone } from '../types';
import { breakText, count } from '../wording';
import { LoadProblem } from './WithEveryone';

/** The admin's own tab: the school's students, people, classes and settings. */
export function ManageScreen() {
  const { data, isPending } = useEveryone();
  const { refreshing, onRefresh } = useRefreshEveryone();
  return (
    <Screen aboveTabs onRefresh={onRefresh} refreshing={refreshing}>
      <Header title="Manage" after={<AccountButton />} />
      <LoadProblem />
      {isPending && <Loading />}
      {data && <Menu everyone={data} />}
    </Screen>
  );
}

function Menu({ everyone: { settings, classes, students, courses, breaks, schedules, announcements, people } }: { everyone: Everyone }) {
  const router = useRouter();
  const today = useToday(settings.time_zone);
  const here = students.filter((student) => !hasLeft(student, today));
  const nextBreak = breaks.find(({ ends_on }) => ends_on >= today);
  const on = people.filter(({ messages_on }) => messages_on);
  const rows: { name: string; line: string; href: Href }[] = [
    { name: 'Students', line: count(here.length, 'student'), href: '/staff/manage/students' },
    { name: 'People', line: `${count(people.length, 'person', 'people')}, ${on.length} with messages on`, href: '/staff/manage/people' },
    { name: 'Classes', line: count(classes.length, 'class', 'classes'), href: '/staff/manage/classes' },
    { name: 'School classes', line: courses.map(({ name }) => name).join(', ') || 'Math, English and so on', href: '/staff/manage/school-classes' },
    { name: 'School breaks', line: nextBreak ? `${nextBreak.name}, ${breakText(nextBreak, today)}` : 'Holidays, such as spring break', href: '/staff/manage/breaks' },
    { name: 'Schedules', line: schedules.map(({ name }) => name).join(', ') || 'For students who come on fewer days', href: '/staff/manage/schedules' },
    { name: 'Announcements', line: announcements.length > 0 ? `The latest: ${fullDate(announcements[0].posted_on, today)}` : 'To all parents, or to some classes', href: '/staff/manage/announcements' },
    { name: 'School', line: settings.school_name, href: '/staff/manage/school' },
  ];
  return (
    <>
      {classes.length === 0 && <AppText>To set up the school, add a class first. Then add its teacher, the students, and their parents.</AppText>}
      <View>
        {rows.map(({ href, ...row }) => (
          <NameRow key={row.name} {...row} onPress={() => router.push(href)} />
        ))}
      </View>
    </>
  );
}
