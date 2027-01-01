import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { NumberSheet } from '@/components/NumberSheet';
import { stepDown, stepUp, type Range } from '@/components/step';
import { useStacked } from '@/components/useStacked';
import { colors, corners, line, spacing, touch } from '@/theme';

type Props = Range & {
  label: string;
  /** null means nothing was entered, which is not the same as zero. */
  value: number | null;
  onChange: (value: number | null) => void;
  /** Shown when the value is null, such as "Not counted". */
  emptyText?: string;
  /** The words for a value, such as "5:00 pm". The number itself by default. */
  say?: (value: number) => string;
  /** For counting while listening: a plus button that is hard to miss. */
  widePlus?: boolean;
  /** Tapping the number opens the keypad. */
  keypad?: boolean;
  /** Puts the label right next to the buttons, when something else starts the line. */
  close?: boolean;
};

export function Stepper({ label, value, onChange, emptyText = '', say = String, widePlus = false, keypad = false, close = false, min, max }: Props) {
  const stacked = useStacked();
  const [typing, setTyping] = useState(false);
  const shown = value === null ? emptyText : say(value);
  const said = {
    accessibilityLabel: `${label}, ${shown}`,
    accessibilityLiveRegion: 'polite',
    style: styles.value,
  } as const;
  const text =
    value === null ? (
      <AppText {...said} variant="label" color={colors.quiet}>
        {shown}
      </AppText>
    ) : (
      <AppText {...said} variant="name" color={colors.thread}>
        {shown}
      </AppText>
    );
  const valueText = keypad ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${shown}, type a number`}
      onPress={() => setTyping(true)}
      style={({ pressed }) => [styles.room, styles.typed, pressed && styles.pressed]}>
      {text}
    </Pressable>
  ) : (
    <View style={[styles.room, widePlus && !stacked && styles.fill]}>{text}</View>
  );
  const less = (
    <StepButton
      icon="minus"
      accessibilityLabel={`${label}, one less`}
      disabled={value === null || value <= min}
      onPress={() => onChange(stepDown(value, { min, max }))}
      fill={stacked}
    />
  );
  const more = (
    <StepButton
      icon="plus"
      accessibilityLabel={`${label}, one more`}
      disabled={value !== null && value >= max}
      onPress={() => onChange(stepUp(value, { min, max }))}
      wide={widePlus}
      fill={stacked}
    />
  );
  const beside = !stacked && !widePlus; // the label and everything else on one line
  return (
    <View style={beside ? styles.row : styles.stepper}>
      <AppText variant="control" weight="medium" style={beside && [styles.fill, close && styles.right]}>
        {label}
      </AppText>
      {stacked && valueText}
      <View style={[styles.row, beside && styles.together]}>
        {less}
        {!stacked && valueText}
        {more}
      </View>
      {typing && (
        <NumberSheet label={label} value={value} min={min} max={max} onChange={onChange} onClose={() => setTyping(false)} />
      )}
    </View>
  );
}

type StepButtonProps = {
  icon: 'plus' | 'minus';
  accessibilityLabel: string;
  disabled: boolean;
  onPress: () => void;
  wide?: boolean;
  /** Share the full width with the other button. */
  fill: boolean;
};

function StepButton({ icon, accessibilityLabel, disabled, onPress, wide, fill }: StepButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        fill && [styles.edged, styles.fill],
        wide && [styles.wide, fill && styles.fillMore],
        disabled && (wide ? styles.wideOff : fill && styles.off),
        pressed && styles.pressed,
      ]}>
      <Icon name={icon} color={disabled ? (wide ? colors.quiet : colors.faint) : wide ? colors.paper : colors.thread} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stepper: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  together: { flexShrink: 1, gap: 0 },
  fill: { flex: 1 },
  right: { textAlign: 'right' },
  value: { textAlign: 'center' },
  room: { minWidth: touch.target, flexShrink: 1, paddingHorizontal: spacing.xs },
  typed: { minHeight: touch.target, justifyContent: 'center', borderBottomWidth: line.thread, borderColor: colors.thread },
  button: { minWidth: touch.target, minHeight: touch.target, borderRadius: corners.round, alignItems: 'center', justifyContent: 'center' },
  edged: { borderWidth: line.thread, borderColor: colors.thread },
  wide: { minWidth: touch.target * 2.5, backgroundColor: colors.thread },
  fillMore: { flex: 3 },
  off: { borderColor: colors.faint },
  wideOff: { backgroundColor: colors.wash, borderColor: colors.wash },
  pressed: { opacity: 0.7 },
});
