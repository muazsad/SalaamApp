import type { ComponentRef, Ref } from 'react';
import { StyleSheet, TextInput, type TextInputProps } from 'react-native';

import { colors, corners, fonts, spacing, textSizes, touch } from '@/theme';

type Props = TextInputProps & { accessibilityLabel: string; ref?: Ref<ComponentRef<typeof TextInput>> };

export function TextField({ style, ...rest }: Props) {
  return <TextInput {...rest} placeholderTextColor={colors.quiet} style={[styles.field, style]} />;
}

const styles = StyleSheet.create({
  field: {
    minHeight: touch.target,
    borderRadius: corners.control,
    borderWidth: 1,
    borderColor: colors.edge,
    backgroundColor: colors.card,
    color: colors.ink,
    fontFamily: fonts.regular,
    fontSize: textSizes.body,
    paddingHorizontal: spacing.m,
    paddingVertical: spacing.m,
  },
});
