import { StyleSheet, View } from 'react-native';

import { Tile } from '@/components/Tile';
import { spacing } from '@/theme';

type Props = {
  choices: readonly { id: string; label: string; caption?: string }[];
  chosen: readonly string[];
  onPress: (id: string) => void;
};

/** Full-width choices under each other, for names that may be long. */
export function Choices({ choices, chosen, onPress }: Props) {
  return (
    <View style={styles.list}>
      {choices.map(({ id, label, caption }) => (
        <Tile
          key={id}
          label={label}
          caption={caption}
          accessibilityLabel={[label, caption].filter(Boolean).join(', ')}
          selected={chosen.includes(id)}
          onPress={() => onPress(id)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ list: { gap: spacing.s } });
