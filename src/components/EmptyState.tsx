import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { colors, spacing } from '@/theme';

type Props = { title: string; message?: string };

/** What a list or page shows when there is nothing in it yet. */
export function EmptyState({ title, message }: Props) {
  return (
    <View style={styles.box}>
      <AppText variant="heading" weight="medium" style={styles.text}>
        {title}
      </AppText>
      {message !== undefined && (
        <AppText color={colors.quiet} style={styles.text}>
          {message}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { padding: spacing.xl, gap: spacing.s, alignItems: 'center' },
  text: { textAlign: 'center' },
});
