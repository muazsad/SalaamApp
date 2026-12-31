import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Grid } from '@/components/Grid';
import { Icon } from '@/components/Icon';
import { Stepper } from '@/components/Stepper';
import { Tile } from '@/components/Tile';
import surahs from '@/features/quran/surahs.json';
import { colors, corners, spacing, touch } from '@/theme';

import { ayahTiles, chooseEnd, chooseStart, edit, MAX_LINES, recited, TILES, type Draft } from '../form';
import type { Student } from '../types';
import { nextText, portionText } from '../wording';
import { AyahSheet } from './AyahSheet';

type Props = { student: Student; draft: Draft; onChange: (draft: Draft) => void };

export function SabaqPortion({ student, draft, onChange }: Props) {
  const [choosing, setChoosing] = useState(false);
  const [asked, setAsked] = useState(TILES);
  const { groups, more } = ayahTiles(student, draft, asked);
  const { start, end, lines, ends_partway } = draft;
  const portion = recited({ kind: 'sabaq', slot: 1 }, draft);

  return (
    <View style={styles.box}>
      <Button
        kind="plain"
        label={start === null ? 'Choose the first ayah' : nextText({ kind: 'sabaq', start_surah: start.surah, start_ayah: start.ayah })}
        onPress={() => setChoosing(true)}
      />
      {start !== null && (
        <AppText variant="heading" weight="semibold" color={portion === null ? colors.quiet : colors.pen} accessibilityLiveRegion="polite">
          {portion === null ? 'Tap the last ayah' : portionText(portion)}
        </AppText>
      )}
      {groups.map((tiles, g) => (
        <View key={tiles[0].surah} style={styles.group}>
          {g > 0 && (
            <AppText variant="label" weight="medium" color={colors.quiet}>
              {surahs[tiles[0].surah - 1].name}
            </AppText>
          )}
          <Grid cell={58} most={5}>
            {tiles.map(({ surah, ayah, lines: upTo, selected }) => (
              <Tile
                key={ayah}
                label={String(ayah)}
                caption={upTo === null ? undefined : linesText(upTo)}
                accessibilityLabel={`${surahs[surah - 1].name} ${ayah}${upTo === null ? '' : `, ${linesText(upTo)}`}`}
                selected={selected}
                onPress={() => onChange(chooseEnd(student, draft, { surah, ayah }))}
              />
            ))}
          </Grid>
        </View>
      ))}
      {more && <Button kind="plain" label="More" onPress={() => setAsked(groups.flat().length + TILES)} />}
      {end !== null && (
        <>
          <Stepper
            label="Lines"
            value={lines}
            onChange={(value) => onChange(edit(draft, { lines: value }))}
            min={1}
            max={MAX_LINES}
            emptyText="Enter the lines"
            keypad
          />
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: ends_partway }}
            onPress={() => onChange(edit(draft, { ends_partway: !ends_partway }))}
            style={({ pressed }) => [styles.checkRow, pressed && styles.pressed]}>
            <View style={[styles.check, ends_partway && styles.checked]}>
              <Icon name="tick" color={colors.card} size={18} />
            </View>
            <AppText variant="control" style={styles.checkText}>{`Stopped partway through ayah ${end.ayah}`}</AppText>
          </Pressable>
        </>
      )}
      {choosing && (
        <AyahSheet
          title="Where did the sabaq start?"
          value={start}
          onChoose={(ayah) => {
            onChange(chooseStart(student, draft, ayah));
            setAsked(TILES);
            setChoosing(false);
          }}
          onClose={() => setChoosing(false)}
        />
      )}
    </View>
  );
}

const linesText = (lines: number) => (lines === 1 ? '1 line' : `${lines} lines`);

const styles = StyleSheet.create({
  box: { gap: spacing.m },
  group: { gap: spacing.s },
  checkRow: { minHeight: touch.target, flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  check: {
    minWidth: spacing.xl,
    minHeight: spacing.xl,
    borderRadius: spacing.xs,
    borderWidth: 1,
    borderColor: colors.edge,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checked: { backgroundColor: colors.pen, borderColor: colors.pen },
  checkText: { flex: 1 },
  pressed: { opacity: 0.7, borderRadius: corners.control },
});
