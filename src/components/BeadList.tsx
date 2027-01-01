import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Bead } from '@/components/Thread';
import { colors, line, spacing, touch } from '@/theme';

type Choice = {
  key: string | number;
  label: string;
  /** Small text under the label. */
  caption?: string;
  selected: boolean;
  onPress: () => void;
};

/** Choices in words, such as days or names, as a list on a thread. A chosen one has a filled bead. */
export function BeadList({ choices }: { choices: readonly Choice[] }) {
  return (
    <View>
      {choices.map(({ key, label, caption, selected, onPress }, n) => (
        <Pressable
          key={key}
          accessibilityRole="button"
          accessibilityLabel={[label, caption].filter(Boolean).join(', ')}
          accessibilityState={{ selected }}
          onPress={onPress}
          style={({ pressed }) => [styles.choice, pressed && styles.pressed]}>
          <View style={styles.side}>
            <View style={[styles.thread, n === 0 && styles.hidden]} />
            <Bead size={22} fill={selected ? colors.thread : undefined} />
            <View style={[styles.thread, n === choices.length - 1 && styles.hidden]} />
          </View>
          <View style={styles.words}>
            <AppText variant="control" weight={selected ? 'semibold' : 'regular'} color={selected ? colors.thread : colors.ink}>
              {label}
            </AppText>
            {caption !== undefined && (
              <AppText variant="small" color={colors.quiet}>
                {caption}
              </AppText>
            )}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  choice: { minHeight: touch.target, flexDirection: 'row', gap: spacing.s },
  side: { alignItems: 'center' },
  thread: { flexGrow: 1, width: line.thread, backgroundColor: colors.thread },
  hidden: { backgroundColor: 'transparent' },
  words: { flex: 1, justifyContent: 'center', paddingVertical: spacing.s },
  pressed: { opacity: 0.7 },
});
