// What a form sends. A page can be older than what someone else has saved since, and sending everything it
// holds would undo that. So it sends only what was changed on it.
//
// A save that failed may have arrived after all, because the answer can get lost on the way back. So whatever a
// failed try sent counts as changed until a save gets through, also when the old value is chosen again. Otherwise
// a child who was linked by mistake and unticked again would stay linked, without a word.

const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((one) => b.includes(one));

/** The order in which things were chosen does not count. */
const same = (a: unknown, b: unknown): boolean => (Array.isArray(a) && Array.isArray(b) ? sameSet(a.map(String), b.map(String)) : a === b);

/** What each try sent that did not get through. */
export type Tried<Values> = readonly Partial<Values>[];

/** Whether a try sent something else than this, which may be what is saved now. */
export const mayBeElse = <Values extends object>(tried: Tried<Values>, key: keyof Values, value: unknown): boolean =>
  tried.some((sent) => key in sent && !same(sent[key], value));

/** Only what differs from how a form was opened, or from what a try sent. */
export const changesIn = <Values extends object>(opened: NoInfer<Partial<Values>>, now: Values, tried: NoInfer<Tried<Values>> = []): Partial<Values> => {
  const keys = (Object.keys(now) as (keyof Values)[]).filter((key) => !same(opened[key], now[key]) || mayBeElse(tried, key, now[key]));
  return Object.fromEntries(keys.map((key) => [key, now[key]])) as Partial<Values>;
};

/** Without any changes there is nothing to send. An update that is sent anyway looks like one that was refused. */
export const hasSome = (changes: object): boolean => Object.keys(changes).length > 0;

/** What to add and what to take away, such as the children of a parent. */
export type Links<Id = string> = { add: Id[]; remove: Id[] };

/** The same for a list: one that a try added is taken away when it is not chosen any more, and the other way around. */
export function linksIn<Id>(opened: readonly Id[], now: readonly Id[], tried: readonly (readonly Id[])[] = []): Links<Id> {
  const maybe = [opened, ...tried]; // each of them may be what is saved now
  return {
    add: now.filter((id) => maybe.some((ids) => !ids.includes(id))),
    remove: [...new Set(maybe.flat())].filter((id) => !now.includes(id)),
  };
}
