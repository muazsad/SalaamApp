import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Sheet } from '@/components/Sheet';
import { dayText, type Day } from '@/lib/dates';
import { spacing } from '@/theme';

import { daysFrom } from '../days';

type Props = {
  title: string;
  /** Today at the school, where the list starts. */
  today: Day;
  /** Earlier days for a list, later days for booking a test. */
  direction: 'earlier' | 'later';
  chosen: Day | null;
  onChoose: (day: Day) => void;
  onClose: () => void;
  children?: ReactNode;
};

/** A list of days to tap, four weeks at a time. */
export function DaySheet({ title, today, direction, chosen, onChoose, onClose, children }: Props) {
  const [weeks, setWeeks] = useState(4);
  return (
    <Sheet title={title} onClose={onClose}>
      {children}
      <View style={styles.list}>
        {daysFrom(today, direction, weeks * 7).map((day) => (
          <Button
            key={day}
            kind={day === chosen ? 'main' : 'plain'}
            label={day === today ? `Today, ${dayText(day)}` : dayText(day)}
            onPress={() => onChoose(day)}
          />
        ))}
      </View>
      <Button kind="plain" label={direction === 'earlier' ? 'Show earlier days' : 'Show later days'} onPress={() => setWeeks(weeks + 4)} />
    </Sheet>
  );
}

const styles = StyleSheet.create({ list: { gap: spacing.s } });
