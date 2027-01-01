import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

// What was loaded a moment ago is not loaded again because another part of the same screen asks for it too. The Manage
// screens used to load the whole school twice. Whatever a save may have changed is always loaded again, however new.
const A_MOMENT = 5_000;

export const queryClient = new QueryClient({
  defaultOptions: {
    // 'always': try even when the phone seems to be offline. Otherwise a save made in flight mode
    // waits silently, and the teacher never hears that it was not saved.
    queries: { networkMode: 'always', retry: 1, staleTime: A_MOMENT },
    mutations: { networkMode: 'always', retry: false },
  },
});

/** Load again when someone comes back to the app. On the web, TanStack Query does this by itself. */
export function refetchWhenOpened(): () => void {
  if (Platform.OS === 'web') return () => {};
  const listener = AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));
  return () => listener.remove();
}
