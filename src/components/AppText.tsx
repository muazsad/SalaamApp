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
  const isDisplay = variant in display;
  const { size, font } = isDisplay ? display[variant as keyof typeof display] : { size: textSizes[variant as keyof typeof textSizes], font: fonts[weight] };
  const fontSize = atScale(size, fontScale);
  return <Text {...rest} style={[{ fontSize, lineHeight: Math.round(fontSize * (isDisplay ? 1.1 : 1.35)), fontFamily: font, color }, style]} />;
}

/**
 * Large text makes a title as many points larger than the body text as it always is, not as many
 * times. Three times a title would leave room for half a word on a line.
 */
function atScale(size: number, fontScale: number): number {
  return fontScale <= 1 || size <= textSizes.body ? size : textSizes.body + (size - textSizes.body) / fontScale;
}
