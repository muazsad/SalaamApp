import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

export const queryClient = new QueryClient({
  defaultOptions: {
    // 'always': try even when the phone seems to be offline. Otherwise a save made in flight mode
    // waits silently, and the teacher never hears that it was not saved.
    queries: { networkMode: 'always', retry: 1 },
    mutations: { networkMode: 'always', retry: false },
  },
});

/** Load again when someone comes back to the app. On the web, TanStack Query does this by itself. */
export function refetchWhenOpened(): () => void {
  if (Platform.OS === 'web') return () => {};
  const listener = AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));
  return () => listener.remove();
}
