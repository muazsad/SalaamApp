import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Beads } from '@/components/Beads';
import { Icon } from '@/components/Icon';
import { Opener } from '@/components/Opener';
import { Stepper } from '@/components/Stepper';
import { TextLink } from '@/components/TextLink';
import { useStacked } from '@/components/useStacked';
import surahs from '@/features/quran/surahs.json';
import { colors, line, spacing, touch } from '@/theme';

import { ayahTiles, chooseEnd, chooseStart, edit, MAX_LINES, recited, TILES, type Draft } from '../form';
import type { Student } from '../types';
import { nextText, portionText } from '../wording';
import { AyahSheet } from './AyahSheet';

type Props = { student: Student; draft: Draft; onChange: (draft: Draft) => void };

export function SabaqPortion({ student, draft, onChange }: Props) {
  const stacked = useStacked();
  const [choosing, setChoosing] = useState(false);
  const [asked, setAsked] = useState(TILES);
  const { groups, more } = ayahTiles(student, draft, asked);
  const { start, end, lines, ends_partway } = draft;
  const portion = recited({ kind: 'sabaq', slot: 1 }, draft);

  const more15 = more && <TextLink label="More" onPress={() => setAsked(groups.flat().length + TILES)} />;

  return (
    <View style={styles.box}>
      <Opener
        label={start === null ? 'Choose the first ayah' : nextText({ kind: 'sabaq', start_surah: start.surah, start_ayah: start.ayah })}
        onPress={() => setChoosing(true)}
      />
      {start !== null && (
        <AppText variant="portion" color={portion === null ? colors.quiet : colors.thread} accessibilityLiveRegion="polite" style={styles.middle}>
          {portion === null ? 'Tap the last ayah' : portionText(portion)}
        </AppText>
      )}
      {groups.map((ayahs, g) => (
        <View key={ayahs[0].surah} style={styles.group}>
          {g > 0 && (
            <AppText variant="label" weight="medium" style={styles.middle}>
              {surahs[ayahs[0].surah - 1].name}
            </AppText>
          )}
          <Beads
            run
            cell={LINES}
            beads={ayahs.map(({ surah, ayah, lines: upTo, selected }) => ({
              key: ayah,
              label: String(ayah),
              below: upTo === null ? undefined : linesText(upTo),
              accessibilityLabel: `${surahs[surah - 1].name} ${ayah}${upTo === null ? '' : `, ${linesText(upTo)}`}`,
              selected,
              onPress: () => onChange(chooseEnd(student, draft, { surah, ayah })),
            }))}
          />
        </View>
      ))}
      {end === null && more15}
      {end !== null && (
        <>
          <View style={!stacked && styles.oneLine}>
            {more15}
            <View style={!stacked && styles.fill}>
              <Stepper
                label="Lines"
                value={lines}
                onChange={(value) => onChange(edit(draft, { lines: value }))}
                min={1}
                max={MAX_LINES}
                emptyText="Enter the lines"
                keypad
                close
              />
            </View>
          </View>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: ends_partway }}
            onPress={() => onChange(edit(draft, { ends_partway: !ends_partway }))}
            style={({ pressed }) => [styles.checkRow, pressed && styles.pressed]}>
            <View style={[styles.check, ends_partway && styles.checked]}>
              <Icon name="tick" color={colors.paper} size={18} thickness={3.4} />
            </View>
            <AppText style={styles.checkText}>{`Stopped partway through ayah ${end.ayah}`}</AppText>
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

/** Room for "16 lines", in normal-size text. */
const LINES = 48;

const linesText = (lines: number) => (lines === 1 ? '1 line' : `${lines} lines`);

const styles = StyleSheet.create({
  box: { gap: spacing.xs },
  group: { gap: spacing.s },
  middle: { textAlign: 'center' },
  oneLine: { flexDirection: 'row', alignItems: 'center' },
  fill: { flex: 1 },
  checkRow: { minHeight: touch.target, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.m },
  check: {
    minWidth: 24,
    minHeight: 24,
    borderRadius: 7,
    borderWidth: line.thread,
    borderColor: colors.thread,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checked: { backgroundColor: colors.thread },
  checkText: { flexShrink: 1 },
  pressed: { opacity: 0.7 },
});
