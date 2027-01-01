import { useState } from 'react';

import { BeadList } from '@/components/BeadList';
import { Beads } from '@/components/Beads';
import { Opener } from '@/components/Opener';
import { Sheet } from '@/components/Sheet';
import { TextField } from '@/components/TextField';
import { useStacked } from '@/components/useStacked';
import type { Ayah } from '@/features/quran/lines';
import surahs from '@/features/quran/surahs.json';

import { ayahsOf } from '../form';

type Props = { title: string; value: Ayah | null; onChoose: (ayah: Ayah) => void; onClose: () => void };

/** Chooses one ayah: first the surah, unless there is one already, then the ayah. */
export function AyahSheet({ title, value, onChoose, onClose }: Props) {
  const [surah, setSurah] = useState(value?.surah ?? null);
  const [search, setSearch] = useState('');
  const stacked = useStacked(); // then the longer hint would be cut off

  if (surah === null) {
    const wanted = search.trim().toLowerCase();
    const found = surahs
      .map(({ name }, index) => ({ name, number: index + 1 }))
      .filter(({ name, number }) => String(number) === wanted || name.toLowerCase().includes(wanted));
    return (
      <Sheet title={title} onClose={onClose}>
        <TextField accessibilityLabel="Search for a surah" placeholder={stacked ? 'Search' : 'Surah name or number'} value={search} onChangeText={setSearch} autoCorrect={false} />
        <BeadList choices={found.map(({ name, number }) => ({ key: number, label: `${number}. ${name}`, selected: false, onPress: () => setSurah(number) }))} />
      </Sheet>
    );
  }
  return (
    <Sheet title={title} onClose={onClose}>
      <Opener label={surahs[surah - 1].name} accessibilityLabel={`${surahs[surah - 1].name} (change surah)`} onPress={() => setSurah(null)} />
      <Beads
        most={6}
        beads={ayahsOf(surah).map((ayah) => ({
          key: ayah,
          label: String(ayah),
          accessibilityLabel: `${surahs[surah - 1].name} ${ayah}`,
          selected: value !== null && value.surah === surah && value.ayah === ayah,
          onPress: () => onChoose({ surah, ayah }),
        }))}
      />
    </Sheet>
  );
}
