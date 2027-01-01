import { Text, useWindowDimensions, type TextProps } from 'react-native';

import { colors, display, fonts, textSizes } from '@/theme';

type Props = TextProps & { color?: string } & (
    | { variant?: keyof typeof textSizes; weight?: keyof typeof fonts }
    // What is read first has a font of its own, with its own weight.
    | { variant: keyof typeof display; weight?: undefined }
  );

/** All text in the app. It follows the phone's text size setting, with no upper limit. */
export function AppText({ variant = 'body', weight = 'regular', color = colors.ink, style, ...rest }: Props) {
  const { fontScale } = useWindowDimensions();
  const look = variant in display ? displayLook(variant as keyof typeof display, fontScale) : looks[variant as keyof typeof textSizes];
  return <Text {...rest} style={[look, !(variant in display) && { fontFamily: fonts[weight] }, { color }, style]} />;
}

const sized = (fontSize: number) => ({ fontSize, lineHeight: Math.round(fontSize * 1.35) });

const looks = {
  control: sized(textSizes.control),
  body: sized(textSizes.body),
  label: sized(textSizes.label),
  small: sized(textSizes.small),
};

/**
 * Large text makes a title as many points larger than the body text as it always is, not as many
 * times. Three times a title would leave room for half a word on a line.
 */
function displayLook(variant: keyof typeof display, fontScale: number) {
  const { size, font } = display[variant];
  const fontSize = fontScale <= 1 ? size : textSizes.body + (size - textSizes.body) / fontScale;
  return { fontSize, lineHeight: Math.round(fontSize * 1.1), fontFamily: font };
}
