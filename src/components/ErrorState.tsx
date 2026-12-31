import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { spacing } from '@/theme';

type Props = { message: string; onRetry: () => void };

/** What a screen shows when loading failed. It is not red, because red only ever means Fail. */
export function ErrorState({ message, onRetry }: Props) {
  return (
    <View style={styles.box}>
      <AppText accessibilityRole="alert" style={styles.text}>
        {message}
      </AppText>
      <Button kind="plain" label="Try again" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { padding: spacing.xl, gap: spacing.l },
  text: { textAlign: 'center' },
});
