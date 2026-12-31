import { View } from 'react-native';

import { Grid } from '@/components/Grid';
import { Tile } from '@/components/Tile';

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

/** Any of a set of juz to tap, each with a few words under its number. */
export function JuzPicker({ choices, chosen, onChoose, canChoose = () => true, say = (juz) => `Juz ${juz}` }: Props) {
  return (
    <View accessibilityLabel="Juz">
      <Grid cell={64} most={5}>
        {choices.map(({ juz, caption }) => (
          <Tile
            key={juz}
            label={String(juz)}
            caption={caption}
            accessibilityLabel={caption ? `${say(juz)}, ${caption}` : say(juz)}
            selected={Array.isArray(chosen) ? chosen.includes(juz) : juz === chosen}
            disabled={!canChoose(juz)}
            onPress={() => onChoose(juz)}
          />
        ))}
      </Grid>
    </View>
  );
}

export const ALL_JUZ = Array.from({ length: 30 }, (_, n) => ({ juz: n + 1 }));
