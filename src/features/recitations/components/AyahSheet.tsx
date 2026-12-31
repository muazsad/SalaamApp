import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Grid } from '@/components/Grid';
import { Sheet } from '@/components/Sheet';
import { TextField } from '@/components/TextField';
import { Tile } from '@/components/Tile';
import type { Ayah } from '@/features/quran/lines';
import surahs from '@/features/quran/surahs.json';
import { spacing } from '@/theme';

import { ayahsOf } from '../form';

type Props = { title: string; value: Ayah | null; onChoose: (ayah: Ayah) => void; onClose: () => void };

/** Chooses one ayah: first the surah, unless there is one already, then the ayah. */
export function AyahSheet({ title, value, onChoose, onClose }: Props) {
  const [surah, setSurah] = useState(value?.surah ?? null);
  const [search, setSearch] = useState('');

  if (surah === null) {
    const wanted = search.trim().toLowerCase();
    const found = surahs
      .map(({ name }, index) => ({ name, number: index + 1 }))
      .filter(({ name, number }) => String(number) === wanted || name.toLowerCase().includes(wanted));
    return (
      <Sheet title={title} onClose={onClose}>
        <TextField accessibilityLabel="Search for a surah" placeholder="Surah name or number" value={search} onChangeText={setSearch} autoCorrect={false} />
        <View style={styles.list}>
          {found.map(({ name, number }) => (
            <Button key={number} kind="plain" label={`${number}. ${name}`} onPress={() => setSurah(number)} />
          ))}
        </View>
      </Sheet>
    );
  }
  return (
    <Sheet title={title} onClose={onClose}>
      <Button kind="plain" label={`${surahs[surah - 1].name} (change surah)`} onPress={() => setSurah(null)} />
      <Grid cell={52}>
        {ayahsOf(surah).map((ayah) => (
          <Tile
            key={ayah}
            label={String(ayah)}
            accessibilityLabel={`${surahs[surah - 1].name} ${ayah}`}
            selected={value !== null && value.surah === surah && value.ayah === ayah}
            onPress={() => onChoose({ surah, ayah })}
          />
        ))}
      </Grid>
    </Sheet>
  );
}

const styles = StyleSheet.create({ list: { gap: spacing.s } });
