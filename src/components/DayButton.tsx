import { Opener } from '@/components/Opener';
import { dayText, type Day } from '@/lib/dates';

type Props = { day: Day; onPress: () => void };

/** The day a list is about. A tap opens the earlier days. */
export function DayButton({ day, onPress }: Props) {
  return <Opener label={dayText(day)} accessibilityLabel={`${dayText(day)}, choose another day`} onPress={onPress} />;
}
