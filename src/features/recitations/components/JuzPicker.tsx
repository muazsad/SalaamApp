import { View } from 'react-native';

import { Grid } from '@/components/Grid';
import { Tile } from '@/components/Tile';

type Props = {
  choices: readonly { juz: number; caption?: string }[];
  chosen: number | null;
  onChoose: (juz: number) => void;
};

/** Any of a set of juz to tap, each with a few words under its number. */
export function JuzPicker({ choices, chosen, onChoose }: Props) {
  return (
    <View accessibilityLabel="Juz">
      <Grid cell={64} most={5}>
        {choices.map(({ juz, caption }) => (
          <Tile
            key={juz}
            label={String(juz)}
            caption={caption}
            accessibilityLabel={caption ? `Juz ${juz}, ${caption}` : `Juz ${juz}`}
            selected={juz === chosen}
            onPress={() => onChoose(juz)}
          />
        ))}
      </Grid>
    </View>
  );
}

export const ALL_JUZ = Array.from({ length: 30 }, (_, n) => ({ juz: n + 1 }));
