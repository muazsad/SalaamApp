import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { useStacked } from '@/components/useStacked';
import { colors, spacing } from '@/theme';

type Props = {
  title: string;
  before?: ReactNode;
  after?: ReactNode;
  /** What stands under the title, such as the class. */
  line?: string;
};

/** Room for the word "Account" beside a title, in normal-size text. */
const SIDE = 64;

/**
 * The top of a screen: its title in the middle, with room for something to tap on the right. A way back
 * goes above the title, which can then be as long as a name. With large text everything does.
 */
export function Header({ line, ...top }: Props) {
  if (line === undefined) return <Top {...top} />;
  return (
    <View>
      <Top {...top} />
      <AppText color={colors.quiet} accessibilityLiveRegion="polite" style={styles.title}>
        {line}
      </AppText>
    </View>
  );
}

function Top({ title, before, after }: Omit<Props, 'line'>) {
  const { fontScale } = useWindowDimensions();
  const stacked = useStacked();
  const words = (
    <AppText variant="title" accessibilityRole="header" style={[styles.title, !before && !stacked && styles.fill]}>
      {title}
    </AppText>
  );
  if (!before && !after) return words;
  if (before || stacked) {
    return (
      <View>
        <View style={[styles.row, Boolean(before) && styles.atEdge]}>
          {before}
          <View style={styles.fill} />
          {after}
        </View>
        {words}
      </View>
    );
  }
  const side = { width: SIDE * fontScale };
  return (
    <View style={styles.row}>
      <View style={side} />
      {words}
      <View style={[side, styles.after]}>{after}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  atEdge: { marginLeft: -spacing.m }, // so that the arrow, not the room around it, starts where the text does
  fill: { flex: 1 },
  title: { textAlign: 'center' },
  after: { alignItems: 'flex-end' },
});
