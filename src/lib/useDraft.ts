import { useEffect, useState } from 'react';

import { changesIn, hasSome, type Links, linksIn, type Tried } from './changes';

type IdIn<List> = List extends readonly (infer Id)[] ? Id : never;
type Lists<Draft> = { [Key in keyof Draft]: Draft[Key] extends readonly unknown[] ? Key : never }[keyof Draft];

/** What one press of Save sends. */
export type ToSend<Draft> = {
  /** Only what was changed. */
  changes: Partial<Draft>;
  /** The same for a list whose entries are saved one by one. */
  links: <Key extends Lists<Draft>>(key: Key) => Links<IdIn<Draft[Key]>>;
  /** Only what an earlier try sent otherwise. For something new, which that try may have added already. */
  corrected: Partial<Draft>;
};

export function toSend<Draft extends object>(opened: Draft, now: Draft, tried: Tried<Draft> = []): ToSend<Draft> {
  const list = <Key extends Lists<Draft>>(from: Partial<Draft>, key: Key) => from[key] as readonly IdIn<Draft[Key]>[];
  return {
    changes: changesIn(opened, now, tried),
    corrected: changesIn(now, now, tried),
    links: (key) => linksIn(list(opened, key), list(now, key), tried.filter((sent) => key in sent).map((sent) => list(sent, key))),
  };
}

type Options<Draft> = {
  /** What was typed as it is saved, such as a name without spaces around it. */
  tidy?: (draft: Draft) => Draft;
  /** Hears whether something on the form is not saved. */
  onEdited?: (edited: boolean) => void;
};

/**
 * What was entered in a form, next to how the form was opened. Every form that sends changes uses this, because
 * it also remembers what was sent without an answer: see `changes.ts`.
 */
export function useDraft<Draft extends object>(start: () => Draft, { tidy = (draft) => draft, onEdited }: Options<Draft> = {}) {
  const [{ opened, draft, tried }, set] = useState<{ opened: Draft; draft: Draft; tried: Tried<Draft> }>(() => {
    const opened = start();
    return { opened, draft: opened, tried: [] };
  });
  const sent = toSend(tidy(opened), tidy(draft), tried);
  const edited = hasSome(sent.changes);
  useEffect(() => onEdited?.(edited), [onEdited, edited]);
  return {
    opened,
    draft,
    edited,
    change: (changes: Partial<Draft>) => set((now) => ({ ...now, draft: { ...now.draft, ...changes } })),
    /** For each press of Save. Until `saved`, or until the form closes, this counts as a try that may have arrived. */
    send: (): ToSend<Draft> => {
      set((now) => ({ ...now, tried: [...now.tried, sent.changes] }));
      return sent;
    },
    /** After a save, for a form that stays open: these changes are saved now. */
    saved: (changes: Partial<Draft>) =>
      set((now) => {
        const saved = { ...now.opened, ...changes };
        return { opened: saved, draft: saved, tried: [] };
      }),
    /**
     * For a form that stays open while someone else saves: it shows theirs, except for what was changed here. When
     * that is what a try sent, the try has arrived after all, so it does not count any more.
     */
    follow: (theirs: Draft) =>
      set((now) => {
        const changed = changesIn(tidy(now.opened), tidy(now.draft), now.tried);
        const mine = Object.fromEntries(Object.entries(now.draft).filter(([key]) => key in changed)) as Partial<Draft>;
        const arrived = now.tried.findLastIndex((sent) => !hasSome(changesIn(tidy(theirs), sent)));
        return { opened: theirs, draft: { ...theirs, ...mine }, tried: now.tried.slice(arrived + 1) };
      }),
  };
}
