import type { Href } from 'expo-router';

/**
 * The list that a student page or the attendance was opened from, and where Back leads. It is in the
 * address (`from=record` for the class list), so that it also holds when a page is loaded again.
 */
export const listOf = (from: string | undefined): Href => (from === 'record' ? '/staff/record' : '/staff/students');
