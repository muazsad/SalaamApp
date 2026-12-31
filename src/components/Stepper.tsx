import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { stepDown, stepUp, type Range } from '@/components/step';
import { colors, corners, spacing, touch } from '@/theme';

type Props = Range & {
  label: string;
  /** null means nothing was entered, which is not the same as zero. */
  value: number | null;
  onChange: (value: number | null) => void;
  /** Shown when the value is null, such as "Not counted". */
  emptyText: string;
  /** For counting while listening: a plus button that is hard to miss. */
  widePlus?: boolean;
};

export function Stepper({ label, value, onChange, emptyText, widePlus = false, min, max }: Props) {
  const shown = value === null ? emptyText : String(value);
  return (
    <View style={styles.stepper}>
      <AppText variant="label" color={colors.quiet}>
        {label}
      </AppText>
      <View style={styles.row}>
        <StepButton
          icon="minus"
          accessibilityLabel={`${label}, one less`}
          disabled={value === null || value <= min}
          onPress={() => onChange(stepDown(value, { min, max }))}
        />
        <AppText
          variant={value === null ? 'control' : 'studentName'}
          weight={value === null ? 'regular' : 'semibold'}
          color={value === null ? colors.quiet : colors.pen}
          accessibilityLabel={`${label}, ${shown}`}
          accessibilityLiveRegion="polite"
          style={styles.value}>
          {shown}
        </AppText>
        <StepButton
          icon="plus"
          accessibilityLabel={`${label}, one more`}
          disabled={value !== null && value >= max}
          onPress={() => onChange(stepUp(value, { min, max }))}
          wide={widePlus}
        />
      </View>
    </View>
  );
}

type StepButtonProps = {
  icon: 'plus' | 'minus';
  accessibilityLabel: string;
  disabled: boolean;
  onPress: () => void;
  wide?: boolean;
};

function StepButton({ icon, accessibilityLabel, disabled, onPress, wide }: StepButtonProps) {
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
  value: { flex: 1, textAlign: 'center' },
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
  disabled: { backgroundColor: colors.paper },
  pressed: { opacity: 0.7 },
});
