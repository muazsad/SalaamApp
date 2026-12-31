// Phase 0 only: shows the shared components, so they can be checked on a phone at normal and
// largest text size. Phase 1 puts the real first screen here.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { ResultPicker, type Result } from '@/components/ResultPicker';
import { Screen } from '@/components/Screen';
import { Stepper } from '@/components/Stepper';
import { Tile } from '@/components/Tile';
import { colors, spacing } from '@/theme';

const TILES = [1, 2, 3, 4, 5, 6, 7, 8];

export default function ComponentsScreen() {
  const [result, setResult] = useState<Result | null>(null);
  const [lines, setLines] = useState<number | null>(6);
  const [mistakes, setMistakes] = useState<number | null>(null);
  const [upTo, setUpTo] = useState(3);
  const [presses, setPresses] = useState(0);

  return (
    <Screen>
      <View>
        <AppText variant="title" weight="semibold" accessibilityRole="header">
          ControlPad
        </AppText>
        <AppText color={colors.quiet}>Shared components, for checking on a phone</AppText>
      </View>

      <Card title="Text">
        <AppText variant="title" weight="semibold">Title</AppText>
        <AppText variant="studentName" weight="semibold">Student name</AppText>
        <AppText variant="heading" weight="medium">Heading</AppText>
        <AppText>Body text, the size most things are written in.</AppText>
        <AppText variant="control">Control</AppText>
        <AppText variant="label" color={colors.quiet}>Label</AppText>
        <AppText variant="small" color={colors.quiet}>Smallest text</AppText>
      </Card>

      <Card title="Result">
        <ResultPicker value={result} onChange={setResult} />
        <Button kind="plain" label="Clear the result" disabled={result === null} onPress={() => setResult(null)} />
      </Card>

      <Card title="Steppers">
        <Stepper label="Lines" value={lines} onChange={setLines} min={1} max={500} emptyText="Not entered" />
        <Stepper label="Mistakes" value={mistakes} onChange={setMistakes} min={0} max={999} emptyText="Not counted" widePlus />
      </Card>

      <Card title="Tiles">
        <View style={styles.tiles}>
          {TILES.map((n) => (
            <Tile
              key={n}
              label={String(n)}
              caption={`${n * 2} lines`}
              accessibilityLabel={`Tile ${n}, ${n * 2} lines`}
              selected={n <= upTo}
              onPress={() => setUpTo(n)}
            />
          ))}
        </View>
      </Card>

      <Card title="Buttons">
        <Button label={presses === 0 ? 'Save' : `Pressed ${presses}`} onPress={() => setPresses(presses + 1)} />
        <Button kind="plain" label="Second choice" onPress={() => setPresses(0)} />
        <Button label="Cannot be pressed" disabled onPress={() => setPresses(0)} />
      </Card>

      <Card title="Nothing to show">
        <EmptyState title="Nothing was recorded on this day." message="Choose another day above." />
      </Card>

      <Card title="Something failed">
        <ErrorState message="Could not load. Check the connection and try again." onRetry={() => setPresses(0)} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s },
});
