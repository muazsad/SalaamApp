export type List = '/staff/record' | '/staff/students';

/**
 * The list that a student page or the attendance was opened from, and where Back leads. It is in the
 * address (`from=record` for the class list), so that it also holds when a page is loaded again.
 */
export const listOf = (from: string | undefined): List => (from === 'record' ? '/staff/record' : '/staff/students');

/** The other way round, for the address of a screen that opens over the student page. */
export const fromList = (list: List): { from?: 'record' } => (list === '/staff/record' ? { from: 'record' } : {});
