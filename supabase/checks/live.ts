// For the checks in this folder that run the app's own code: the running local stack, someone signed
// in, and a copy of everything the server sends.
import { signInWithCode, signOut } from '@/features/auth/api';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const secret = process.env.LOCAL_SECRET_KEY ?? '';

export const student = (n: number) => `00000000-0000-4000-8000-0000000003${String(n).padStart(2, '0')}`;

/** The ids of the two classes. Students 21 to 25 came later, and are in Class 1. */
export const inClass1 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 21, 22, 23, 24, 25].map(student);
export const inClass2 = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20].map(student);

/** Every mistake count is set to this for as long as the checks run, so that it is easy to spot. */
export const COUNT = 987;

const { realFetch } = globalThis as unknown as { realFetch: typeof fetch }; // see jest-environment.js

type Sent = { address: string; body: unknown };
/** What the server sent since the last sign-in. */
export let sent: Sent[] = [];
export const forgetSent = () => void (sent = []);

/** As the server: no rule holds it back. For setting things up, and for looking at the truth. */
export async function asServer<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await realFetch(`${url}${path}`, {
    method,
    headers: { apikey: secret, 'content-type': 'application/json', prefer: 'return=representation,resolution=merge-duplicates' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${path}: ${response.status} ${await response.text()}`);
  return (await response.json()) as T;
}

/** Signs in with a code, as the app does. The code is taken from the server, not from the inbox. */
export async function signIn(email: string) {
  await signOut();
  const { email_otp } = await asServer<{ email_otp: string }>('/auth/v1/admin/generate_link', 'POST', { type: 'magiclink', email });
  await signInWithCode({ email, code: email_otp });
  forgetSent();
}

/** Every key and every value inside an answer. */
export function* insideOf(value: unknown): Generator<unknown> {
  yield value;
  if (value !== null && typeof value === 'object') {
    for (const [key, one] of Object.entries(value)) {
      if (!Array.isArray(value)) yield key;
      yield* insideOf(one);
    }
  }
}

/** Nothing that was sent holds the id or the name of a student who is not named here. */
export async function expectNoOtherStudent(own: string[]) {
  expect(sent.length).toBeGreaterThan(10);
  const everyone = await asServer<{ id: string; full_name: string }[]>('/rest/v1/students?select=id,full_name');
  expect(everyone).toHaveLength(25);
  const others = everyone.filter(({ id }) => !own.includes(id)).flatMap(({ id, full_name }) => [id, full_name]);
  for (const { body } of sent) expect([...insideOf(body)].filter((one) => others.includes(String(one)))).toEqual([]);
}

type MistakeRow = { recitation_id: string; mistakes: number };
let realCounts: MistakeRow[];

/** Copies everything the server sends, with counts that stand out. Call stopWatching afterwards. */
export async function startWatching() {
  realCounts = await asServer<MistakeRow[]>('/rest/v1/recitation_mistakes?select=*');
  expect(realCounts.length).toBeGreaterThan(20);
  await asServer('/rest/v1/recitation_mistakes?mistakes=gte.0', 'PATCH', { mistakes: COUNT });
  globalThis.fetch = async (address, options) => {
    const response = await realFetch(address, options);
    const text = await response.clone().text();
    sent.push({ address: String(address), body: text === '' ? null : JSON.parse(text) });
    return response;
  };
}

export async function stopWatching() {
  await signOut();
  await asServer('/rest/v1/recitation_mistakes', 'POST', realCounts);
}
