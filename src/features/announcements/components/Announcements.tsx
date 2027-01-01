import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Section } from '@/components/Section';
import { ErrorState } from '@/components/ErrorState';
import { Sheet } from '@/components/Sheet';
import { fullDate } from '@/features/children/days';
import { listed } from '@/features/people/wording';
import type { Day } from '@/lib/dates';
import { colors } from '@/theme';

import type { MyAnnouncement } from '../api';
import { useAnnouncements, useMarkRead } from '../hooks';

type Props = { today: Day };

/** The latest announcement that this parent has not read. The next one comes after it. */
export function NewAnnouncement({ today }: Props) {
  const { data, isError, refetch } = useAnnouncements();
  const read = useMarkRead();
  if (!data) return isError ? <ErrorState message="Could not load the announcements. Check the connection and try again." onRetry={() => void refetch()} /> : null;
  const fresh = data.filter(({ is_new }) => is_new);
  const one = fresh.at(0);
  if (!one) return null;
  return (
    <Section title={fresh.length === 1 ? 'From the school' : `From the school, ${fresh.length} new`}>
      <Words {...one} today={today} />
      {read.isError && read.variables === one.id && (
        <AppText accessibilityRole="alert" weight="medium">
          Not saved. Check the connection and try again.
        </AppText>
      )}
      <Button kind="plain" label="I have read it" disabled={read.isPending} onPress={() => read.mutate(one.id)} />
    </Section>
  );
}

/** Opens all of them, to read one again. */
export function AllAnnouncements({ today }: Props) {
  const { data } = useAnnouncements();
  const [open, setOpen] = useState(false);
  if (!data || data.length === 0) return null;
  return (
    <>
      <Button kind="plain" label="Announcements" onPress={() => setOpen(true)} />
      {open && (
        <Sheet title="Announcements" onClose={() => setOpen(false)}>
          {data.map((one) => (
            <Section key={one.id}>
              <Words {...one} today={today} />
            </Section>
          ))}
        </Sheet>
      )}
    </>
  );
}

function Words({ text, classes, posted_on, today }: MyAnnouncement & Props) {
  const day = fullDate(posted_on, today);
  return (
    <View>
      <AppText variant="label" color={colors.quiet}>
        {classes === null ? day : `${day}, for ${listed(classes)}`}
      </AppText>
      <AppText>{text}</AppText>
    </View>
  );
}
