import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { dayText, type Day } from '@/lib/dates';
import { colors, spacing, touch } from '@/theme';

type Props = { day: Day; onPress: () => void };

/** The day a list is about. A tap opens the earlier days. */
export function DayButton({ day, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${dayText(day)}, choose another day`}
      onPress={onPress}
      style={({ pressed }) => [styles.day, pressed && styles.pressed]}>
      <AppText variant="control" weight="medium" color={colors.thread} style={styles.text}>
        {dayText(day)}
      </AppText>
      <Icon name="down" color={colors.thread} size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  day: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.s, minHeight: touch.target },
  text: { flexShrink: 1, textAlign: 'center' },
  pressed: { opacity: 0.7 },
});
