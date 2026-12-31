import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { NumberSheet } from '@/components/NumberSheet';
import { stepDown, stepUp, type Range } from '@/components/step';
import { useStacked } from '@/components/useStacked';
import { colors, corners, spacing, touch } from '@/theme';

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
};

export function Stepper({ label, value, onChange, emptyText = '', say = String, widePlus = false, keypad = false, min, max }: Props) {
  const stacked = useStacked();
  const [typing, setTyping] = useState(false);
  const shown = value === null ? emptyText : say(value);
  const text = (
    <AppText
      variant={value === null ? 'control' : 'studentName'}
      weight={value === null ? 'regular' : 'semibold'}
      color={value === null ? colors.quiet : colors.pen}
      accessibilityLabel={`${label}, ${shown}`}
      accessibilityLiveRegion="polite"
      style={[styles.value, !stacked && !keypad && styles.valueBetween]}>
      {shown}
    </AppText>
  );
  const valueText = keypad ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${shown}, type a number`}
      onPress={() => setTyping(true)}
      style={({ pressed }) => [styles.typed, !stacked && styles.valueBetween, pressed && styles.pressed]}>
      {text}
    </Pressable>
  ) : (
    text
  );
  return (
    <View style={styles.stepper}>
      <AppText variant="label" color={colors.quiet}>
        {label}
      </AppText>
      {stacked && valueText}
      <View style={styles.row}>
        <StepButton
          icon="minus"
          accessibilityLabel={`${label}, one less`}
          disabled={value === null || value <= min}
          onPress={() => onChange(stepDown(value, { min, max }))}
          fill={stacked}
        />
        {!stacked && valueText}
        <StepButton
          icon="plus"
          accessibilityLabel={`${label}, one more`}
          disabled={value !== null && value >= max}
          onPress={() => onChange(stepUp(value, { min, max }))}
          wide={widePlus}
          fill={stacked}
        />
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
        wide && styles.wide,
        fill && (wide ? styles.fillWide : styles.fill),
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}>
      <Icon name={icon} color={disabled ? colors.edge : colors.pen} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stepper: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  value: { textAlign: 'center' },
  valueBetween: { flex: 1 },
  typed: {
    minHeight: touch.target,
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderColor: colors.edge,
  },
  button: {
    minWidth: touch.target,
    minHeight: touch.target,
    borderRadius: corners.control,
    borderWidth: 1,
    borderColor: colors.edge,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wide: { minWidth: touch.target * 2.5 },
  fill: { flexGrow: 1 },
  fillWide: { flexGrow: 3 },
  disabled: { backgroundColor: colors.paper },
  pressed: { opacity: 0.7 },
});
