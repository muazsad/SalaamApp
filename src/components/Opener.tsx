import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { colors, spacing, touch } from '@/theme';

type Props = {
  label: string;
  /** What a screen reader says, when the label does not say what a tap does. */
  accessibilityLabel?: string;
  /** For a name. */
  large?: boolean;
  onPress: () => void;
};

/** What is chosen now, in the middle of the screen, with an arrow. A tap opens the other choices. */
export function Opener({ label, accessibilityLabel, large = false, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.opener, pressed && styles.pressed]}>
      {large ? (
        <AppText variant="name" color={colors.thread} style={styles.text}>
          {label}
        </AppText>
      ) : (
        <AppText variant="control" weight="medium" color={colors.thread} style={styles.text}>
          {label}
        </AppText>
      )}
      <Icon name="down" color={colors.thread} size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  opener: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.s, minHeight: touch.target },
  text: { flexShrink: 1, minWidth: 0, textAlign: 'center' }, // without the 0, a browser does not break a very long word
  pressed: { opacity: 0.7 },
});
