import type { Href } from 'expo-router';

import type { View } from './rules';

/** The first screen of each view. */
export const HOMES = { staff: '/staff/record', parent: '/parent/record' } satisfies Record<View, Href>;

/** The same screens, in the form that a route guard takes. */
export const HOME_ROUTES = {
  staff: { name: 'staff', params: { screen: '(tabs)', params: { screen: 'record/index' } } },
  parent: { name: 'parent', params: { screen: 'record/index' } },
} satisfies Record<View, object>;
