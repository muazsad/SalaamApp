const LISTS = { record: '/staff/record', students: '/staff/students', summary: '/staff/summary' } as const;
type From = keyof typeof LISTS;
export type List = (typeof LISTS)[From];

const isFrom = (from: string | undefined): from is From => from !== undefined && Object.keys(LISTS).includes(from);

/**
 * The list that a student page or the attendance was opened from, and where Back leads. It is in the
 * address (`from=record` for the class list), so that it also holds when a page is loaded again.
 */
export const listOf = (from: string | undefined): List => LISTS[isFrom(from) ? from : 'students'];

/** The other way round, for the address of a screen that opens over the student page. */
export function fromList(list: List): { from?: From } {
  const from = (Object.keys(LISTS) as From[]).find((one) => LISTS[one] === list);
  return from === undefined || from === 'students' ? {} : { from };
}
