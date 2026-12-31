// The one connection to Supabase. Only features/*/api.ts may import this file.
import 'expo-sqlite/localStorage/install'; // gives the phone a localStorage, where the session is kept
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import type { Database } from '@/types/database';

// Both values are public. What a person can read is decided by the rules in the database.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** False when the app was started without being told where its database is. */
export const hasDatabase = Boolean(url && publishableKey);

// The stand-ins lead nowhere. They let the app open, so that it can say what is missing.
export const supabase = createClient<Database>(url || 'http://127.0.0.1', publishableKey || 'missing', {
  // TanStack Query already tries again. Both together would keep someone waiting for 15 seconds.
  db: { retry: false },
  auth: {
    storage: localStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

/** Gives the rows of an answer, or fails the way TanStack Query expects. */
export function rows<T>({ data, error }: { data: T; error: Error | null }): NonNullable<T> {
  if (error) throw error;
  if (data == null) throw new Error('The server sent nothing.');
  return data;
}

// Keep the session fresh only while the app is open in front of someone.
AppState.addEventListener('change', (state) => {
  if (state === 'active') void supabase.auth.startAutoRefresh();
  else void supabase.auth.stopAutoRefresh();
});
