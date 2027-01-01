import { View } from 'react-native';

import { Beads } from '@/components/Beads';

type Props = {
  choices: readonly { juz: number; caption?: string }[];
  /** One juz, or several where more than one may be chosen. */
  chosen: number | null | readonly number[];
  onChoose: (juz: number) => void;
  /** Whether a juz can be tapped. All of them by default. */
  canChoose?: (juz: number) => boolean;
  /** What a screen reader calls each one, when a screen has more than one set. */
  say?: (juz: number) => string;
};

/** Room for "12 days", in normal-size text. */
const CAPTION = 48;

/** Any of a set of juz to tap, each with a few words under its number. */
export function JuzPicker({ choices, chosen, onChoose, canChoose = () => true, say = (juz) => `Juz ${juz}` }: Props) {
  return (
    <View accessibilityLabel="Juz">
      <Beads
        most={choices.some(({ caption }) => caption !== undefined) ? 5 : 6}
        cell={CAPTION}
        beads={choices.map(({ juz, caption }) => ({
          key: juz,
          label: String(juz),
          below: caption,
          accessibilityLabel: caption ? `${say(juz)}, ${caption}` : say(juz),
          selected: Array.isArray(chosen) ? chosen.includes(juz) : juz === chosen,
          disabled: !canChoose(juz),
          onPress: () => onChoose(juz),
        }))}
      />
    </View>
  );
}

export const ALL_JUZ = Array.from({ length: 30 }, (_, n) => ({ juz: n + 1 }));
