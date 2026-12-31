import { createContext, type PropsWithChildren, use, useState } from 'react';

const Choice = createContext<[string | null, (childId: string) => void]>([null, () => {}]);

/** Remembers which child a parent is looking at, for both parent screens. */
export function ChosenChild({ children }: PropsWithChildren) {
  const choice = useState<string | null>(null);
  return <Choice value={choice}>{children}</Choice>;
}

/** The chosen child's id, or null while the parent has not chosen, and a way to choose one. */
export const useChosenChild = () => use(Choice);
