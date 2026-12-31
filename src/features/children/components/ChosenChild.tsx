import { createContext, type PropsWithChildren, use, useState } from 'react';

import type { Day } from '@/lib/dates';

/** The day is only there when it was opened from a message. The number tells two such openings apart. */
type Choice = { childId: string | null; day: Day | null; opened: number };
const NOTHING: Choice = { childId: null, day: null, opened: 0 };

const Chosen = createContext<[Choice, (childId: string, day?: Day) => void]>([NOTHING, () => {}]);

/** Remembers which child a parent is looking at, for both parent screens. */
export function ChosenChild({ children }: PropsWithChildren) {
  const [choice, setChoice] = useState(NOTHING);
  const choose = (childId: string, day: Day | null = null) => setChoice(({ opened }) => ({ childId, day, opened: opened + 1 }));
  return <Chosen value={[choice, choose]}>{children}</Chosen>;
}

/** What is chosen, with null for the child while the parent has not chosen, and a way to choose. */
export const useChosenChild = () => use(Chosen);
