import 'expo-sqlite/localStorage/install';

const KEY = 'last-view';

/** The view that was open last on this phone, for people who have two. */
export const lastView = {
  read: () => localStorage.getItem(KEY),
  save: (view: string) => localStorage.setItem(KEY, view),
  forget: () => localStorage.removeItem(KEY),
};
