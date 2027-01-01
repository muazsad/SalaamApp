import { type ReactNode, useState } from 'react';
import { Text, useWindowDimensions, type TextProps } from 'react-native';

import { mayBreak, wordFit } from '@/components/wordFit';
import { colors, display, fonts, textSizes } from '@/theme';

type Props = TextProps & { color?: string } & (
    | { variant?: keyof typeof textSizes; weight?: keyof typeof fonts }
    // What is read first has a font of its own, with its own weight.
    | { variant: keyof typeof display; weight?: undefined }
  );

/**
 * All text in the app. It follows the phone's text size setting. The only limit is that a word is never broken
 * in the middle: a text with a word that is too long for its line gets smaller until the word fits.
 */
export function AppText({ variant = 'body', weight = 'regular', color = colors.ink, style, ...rest }: Props) {
  const { width, fontScale } = useWindowDimensions();
  const isDisplay = variant in display;
  const { size, font } = isDisplay ? display[variant as keyof typeof display] : { size: textSizes[variant as keyof typeof textSizes], font: fonts[weight] };
  const usual = atScale(size, fontScale);

  const words = plainText(rest.children);
  const about = `${words} ${usual} ${width}`;
  const [fitted, setFitted] = useState({ about, fit: 1 }); // for other words it starts again
  const fit = fitted.about === about ? fitted.fit : 1;
  // Never smaller than the smallest text of the app at the phone's normal setting.
  const fontSize = Math.max(usual * fit, Math.min(usual, textSizes.small / fontScale));
  const look = mayBreak(words, usual * fontScale, width * NARROW);

  return (
    <Text
      {...rest}
      onTextLayout={
        look
          ? ({ nativeEvent }) => {
              const less = wordFit(words, nativeEvent.lines);
              if (less < 1) setFitted({ about, fit: fit * less * 0.98 }); // a little room, for rounding
            }
          : undefined
      }
      style={[{ fontSize, lineHeight: Math.round(fontSize * (isDisplay ? 1.1 : 1.35)), fontFamily: font, color }, style]}
    />
  );
}

/** The narrowest place for a text, as a part of the width of the phone. */
const NARROW = 1 / 4;

const plainText = (children: ReactNode): string =>
  Array.isArray(children) ? children.map(plainText).join('') : typeof children === 'string' || typeof children === 'number' ? String(children) : '';

/**
 * Large text makes a title as many points larger than the body text as it always is, not as many
 * times. Three times a title would leave room for half a word on a line.
 */
function atScale(size: number, fontScale: number): number {
  return fontScale <= 1 || size <= textSizes.body ? size : textSizes.body + (size - textSizes.body) / fontScale;
}
