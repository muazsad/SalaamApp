// Jest has no phone storage, so tests keep localStorage in memory. Without this, any test that loads
// lib/supabase.ts would fail.
jest.mock('expo-sqlite/localStorage/install', () => {
  const saved = new Map();
  globalThis.localStorage = {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => void saved.set(key, String(value)),
    removeItem: (key) => void saved.delete(key),
  };
});
