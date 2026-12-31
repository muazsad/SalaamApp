// The one connection to Supabase. Only features/*/api.ts may import this file.
import 'expo-sqlite/localStorage/install'; // gives the phone a localStorage, where the session is kept
import { createClient, FunctionsHttpError } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import type { Database } from '@/types/database';
import type { PeopleProblem, PeopleRequest } from '../../supabase/functions/_shared/people';

// Both values are public. What a person can read is decided by the rules in the database.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** False when the app was started without being told where its database is. */
export const hasDatabase = Boolean(url && publishableKey);

/** The local stack of `npm run phone`. A hosted project is always reached over https. */
export const isLocalDatabase = url?.startsWith('http://') ?? false;

// The stand-ins lead nowhere. They let the app open, so that it can say what is missing.
export const supabase = createClient<Database>(url || 'http://127.0.0.1', publishableKey || 'missing', {
  // TanStack Query already tries again. Both together would keep someone waiting for 15 seconds.
  // And after 15 seconds without an answer it gives up. A save on a dead connection has to say so, not wait.
  db: { retry: false, timeout: 15_000 },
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

/** Something the server refused, with the reason. */
export class Refused extends Error {
  constructor(readonly problem: PeopleProblem | 'name_taken') {
    super(problem);
  }
}

/** Calls one of our own Edge Functions, and gives the id of the person it was about. */
export async function callFunction(name: 'manage-people' | 'delete-my-account', body?: PeopleRequest): Promise<string> {
  const { data, error } = await supabase.functions.invoke<{ person_id: string }>(name, { body });
  if (error instanceof FunctionsHttpError) {
    // Without a reason of ours, it is the server around the function that failed.
    const answer: { problem?: PeopleProblem } | null = await error.context.json().catch(() => null);
    if (answer?.problem) throw new Refused(answer.problem);
  }
  if (error) throw error;
  if (!data) throw new Error('The server sent nothing.');
  return data.person_id;
}

// Keep the session fresh only while the app is open in front of someone.
AppState.addEventListener('change', (state) => {
  if (state === 'active') void supabase.auth.startAutoRefresh();
  else void supabase.auth.stopAutoRefresh();
});
