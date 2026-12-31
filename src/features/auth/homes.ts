import type { Href } from 'expo-router';

import type { View } from './rules';

/** The first screen of each view. */
export const HOMES = { staff: '/staff/record', parent: '/parent/record' } satisfies Record<View, Href>;
