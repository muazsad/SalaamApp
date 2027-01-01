import { type ComponentProps, useId } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { TextField } from '@/components/TextField';
import { colors, spacing } from '@/theme';

type Props = Omit<ComponentProps<typeof TextField>, 'accessibilityLabel'> & {
  label: string;
  /** What is wrong with what was typed. It is not red, because red only ever means Fail. */
  problem?: string | null;
  /** Small text under the field, such as what was entered last time. */
  caption?: string;
};

export function Field({ label, problem = null, caption, ...rest }: Props) {
  const id = useId();
  return (
    <View style={styles.field}>
      <AppText variant="label" weight="medium" color={colors.thread} nativeID={id}>
        {label}
      </AppText>
      <TextField accessibilityLabel={label} accessibilityLabelledBy={id} {...rest} />
      {caption !== undefined && (
        <AppText variant="label" color={colors.quiet}>
          {caption}
        </AppText>
      )}
      {problem !== null && (
        <AppText weight="medium" accessibilityRole="alert">
          {problem}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ field: { gap: spacing.xs } });
