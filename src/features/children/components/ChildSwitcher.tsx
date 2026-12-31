import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Sheet } from '@/components/Sheet';
import { colors, spacing, touch } from '@/theme';

import type { Child } from '../types';

type Props = { all: readonly Child[]; child: Child; onChoose: (childId: string) => void };

/** The child's name. For a parent with several children, a tap on it opens the list of them. */
export function ChildSwitcher({ all, child, onChoose }: Props) {
  const [choosing, setChoosing] = useState(false);
  const name = (
    <AppText variant="studentName" weight="semibold" color={all.length > 1 ? colors.pen : colors.ink} style={styles.name}>
      {child.full_name}
    </AppText>
  );
  if (all.length === 1) return name;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${child.full_name}, choose another child`}
        onPress={() => setChoosing(true)}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        {name}
        <Icon name="down" color={colors.pen} />
      </Pressable>
      {choosing && (
        <Sheet title="Which child?" onClose={() => setChoosing(false)}>
          {all.map(({ id, full_name }) => (
            <Button
              key={id}
              kind={id === child.id ? 'main' : 'plain'}
              label={full_name}
              onPress={() => {
                onChoose(id);
                setChoosing(false);
              }}
            />
          ))}
        </Sheet>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: touch.target },
  name: { flexShrink: 1, minWidth: 0 }, // without the 0, a browser does not break a very long word
  pressed: { opacity: 0.7 },
});
