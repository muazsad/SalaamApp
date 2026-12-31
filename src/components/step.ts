export type Range = { min: number; max: number };

/**
 * The value after a tap on plus. The first tap on an empty value (null) counts as one, or as the
 * smallest value allowed when that is higher.
 */
export function stepUp(value: number | null, { min, max }: Range): number {
  return Math.min(max, Math.max(min, (value ?? 0) + 1));
}

/** The value after a tap on minus. An empty value stays empty: not counted is not zero. */
export function stepDown(value: number | null, { min, max }: Range): number | null {
  return value === null ? null : Math.min(max, Math.max(min, value - 1));
}

/** What was typed on the keypad, or null when it is not a whole number in the range. */
export function readNumber(text: string, { min, max }: Range): number | null {
  if (!/^\d+$/.test(text.trim())) return null;
  const value = Number(text);
  return value >= min && value <= max ? value : null;
}
