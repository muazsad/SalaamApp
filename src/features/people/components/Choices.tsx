import { BeadList } from '@/components/BeadList';

type Props = {
  choices: readonly { id: string; label: string; caption?: string }[];
  chosen: readonly string[];
  onPress: (id: string) => void;
};

/** Choices under each other, for names that may be long. */
export function Choices({ choices, chosen, onPress }: Props) {
  return <BeadList choices={choices.map(({ id, ...words }) => ({ key: id, ...words, selected: chosen.includes(id), onPress: () => onPress(id) }))} />;
}
