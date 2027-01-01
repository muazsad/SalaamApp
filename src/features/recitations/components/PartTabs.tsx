import { TickTabs } from '@/components/TickTabs';

import { partName, recordOf, samePart } from '../lesson';
import type { Part, Student } from '../types';

type Props = { student: Student; parts: readonly Part[]; current: Part; onChoose: (part: Part) => void };

/** The parts of the lesson, with a tick on the ones that are done. */
export function PartTabs({ student, parts, current, onChoose }: Props) {
  return (
    <TickTabs
      tabs={parts.map((part) => ({
        key: partName(part, parts),
        name: partName(part, parts),
        done: recordOf(student, part) !== null,
        selected: samePart(part, current),
        onPress: () => onChoose(part),
      }))}
    />
  );
}
