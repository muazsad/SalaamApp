// What only the test site has. In the real app this is all there is: nothing. metro.config.js puts
// on.tsx in its place for the web version of the test site, and for nothing else.
import type { ComponentType } from 'react';

export type TestSite = {
  /** At the top of every screen: that nothing here is real. */
  Banner: ComponentType;
  /** Takes the place of the sign-in form: a button for each kind of person. */
  TryAs: ComponentType;
  /** Takes the place of "Delete account", because everyone who tries the app shares the same logins. */
  SharedLogin: ComponentType;
  /** Which emails and phone numbers the test database takes. */
  MadeUpOnly: ComponentType;
};

export const testSite: TestSite | null = null as TestSite | null;
