import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { colors, spacing } from '@/theme';

/** One question of a form: its title, and the choices or the field under it. */
export function FormPart({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <View style={styles.part}>
      <AppText variant="control" weight="semibold" color={colors.thread}>
        {title}
      </AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ part: { gap: spacing.s, paddingTop: spacing.s } });
