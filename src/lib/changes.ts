// What a form sends. A page can be older than what someone else has saved since, and sending everything it
// holds would undo that. So it sends only what was changed on it.

const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((one) => b.includes(one));

/** Only what differs from how a form was opened. The order in which things were chosen does not count. */
export const changesIn = <Values extends object>(opened: NoInfer<Partial<Values>>, now: Values): Partial<Values> => {
  const keys = (Object.keys(now) as (keyof Values)[]).filter((key) => {
    const [before, after] = [opened[key], now[key]];
    return Array.isArray(before) && Array.isArray(after) ? !sameSet(before.map(String), after.map(String)) : before !== after;
  });
  return Object.fromEntries(keys.map((key) => [key, now[key]])) as Partial<Values>;
};

/** Without any changes there is nothing to send. An update that is sent anyway looks like one that was refused. */
export const hasSome = (changes: object): boolean => Object.keys(changes).length > 0;
