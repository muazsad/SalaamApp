import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { BeadList } from '@/components/BeadList';
import { Opener } from '@/components/Opener';
import { Sheet } from '@/components/Sheet';

import type { Child } from '../types';

type Props = { all: readonly Child[]; child: Child; onChoose: (childId: string) => void };

/** The child's name. For a parent with several children, a tap on it opens the list of them. */
export function ChildSwitcher({ all, child, onChoose }: Props) {
  const [choosing, setChoosing] = useState(false);
  if (all.length === 1) {
    return (
      <AppText variant="name" style={styles.name}>
        {child.full_name}
      </AppText>
    );
  }
  return (
    <>
      <Opener large label={child.full_name} accessibilityLabel={`${child.full_name}, choose another child`} onPress={() => setChoosing(true)} />
      {choosing && (
        <Sheet title="Which child?" onClose={() => setChoosing(false)}>
          <BeadList
            choices={all.map(({ id, full_name }) => ({
              key: id,
              label: full_name,
              selected: id === child.id,
              onPress: () => {
                onChoose(id);
                setChoosing(false);
              },
            }))}
          />
        </Sheet>
      )}
    </>
  );
}

const styles = StyleSheet.create({ name: { textAlign: 'center' } });
