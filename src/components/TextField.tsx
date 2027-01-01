import type { ComponentRef, Ref } from 'react';
import { StyleSheet, TextInput, type TextInputProps } from 'react-native';

import { colors, fonts, line, spacing, textSizes, touch } from '@/theme';

type Props = TextInputProps & { accessibilityLabel: string; ref?: Ref<ComponentRef<typeof TextInput>> };

/** A line to write on. */
export function TextField({ style, ...rest }: Props) {
  return <TextInput {...rest} placeholderTextColor={colors.quiet} style={[styles.field, style]} />;
}

const styles = StyleSheet.create({
  field: {
    minHeight: touch.target,
    borderBottomWidth: line.thread,
    borderColor: colors.thread,
    color: colors.ink,
    fontFamily: fonts.regular,
    fontSize: textSizes.control,
    paddingVertical: spacing.s,
  },
});
