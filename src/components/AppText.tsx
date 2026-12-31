import { StyleSheet, Text, type TextProps } from 'react-native';

import { colors, fonts, textSizes } from '@/theme';

type Props = TextProps & {
  variant?: keyof typeof textSizes;
  weight?: keyof typeof fonts;
  color?: string;
};

/** All text in the app. It follows the phone's text size setting, with no upper limit. */
export function AppText({
  variant = 'body',
  weight = 'regular',
  color = colors.ink,
  style,
  ...rest
}: Props) {
  return <Text {...rest} style={[styles[variant], { fontFamily: fonts[weight], color }, style]} />;
}

const sized = (fontSize: number) => ({ fontSize, lineHeight: Math.round(fontSize * 1.35) });

const styles = StyleSheet.create({
  title: sized(textSizes.title),
  studentName: sized(textSizes.studentName),
  heading: sized(textSizes.heading),
  body: sized(textSizes.body),
  control: sized(textSizes.control),
  label: sized(textSizes.label),
  small: sized(textSizes.small),
});
