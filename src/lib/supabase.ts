// The one connection to Supabase. Only features/*/api.ts may import this file.
import 'expo-sqlite/localStorage/install'; // gives the phone a localStorage, where the session is kept
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import type { Database } from '@/types/database';

// Both values are public. What a person can read is decided by the rules in the database.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !publishableKey) {
  throw new Error('The app does not know its database. See "Connect the app to the local database" in README.md.');
}

export const supabase = createClient<Database>(url, publishableKey, {
  auth: {
    storage: localStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Keep the session fresh only while the app is open in front of someone.
AppState.addEventListener('change', (state) => {
  if (state === 'active') void supabase.auth.startAutoRefresh();
  else void supabase.auth.stopAutoRefresh();
});
