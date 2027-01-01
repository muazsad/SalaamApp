// Signing out with the real Supabase client, on a connection where the server's answer does not come.
import { AuthApiError, AuthRefreshDiscardedError } from '@supabase/supabase-js';

import * as messages from '@/features/messages/api';
import { syncThisPhone, whileLeaving } from '@/features/messages/thisPhone';
import { supabase } from '@/lib/supabase';

import * as api from './api';
import { SessionEnded } from './rules';

jest.mock('@/features/messages/api');

const USERS = { 'amina@example.com': 'user-1', 'kareem@example.com': 'user-2' };
type Email = keyof typeof USERS;
const part = (value: object) => btoa(JSON.stringify(value)).replace(/=/g, '');
function session(email: Email) {
  const expires_at = Math.round(Date.now() / 1000) + 3600;
  const access_token = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: USERS[email], exp: expires_at })}.c2lnbmF0dXJl`;
  return { access_token, refresh_token: 'made-up', token_type: 'bearer', expires_in: 3600, expires_at, user: { id: USERS[email], email } };
}

let answer: () => void; // the server's, to signing out
const signIn = (email: Email) => api.signInWithPassword({ email, password: 'made-up' });

beforeEach(async () => {
  jest.spyOn(globalThis, 'fetch').mockImplementation((address, init) => {
    const ok = (body: string | null, status: number) => new Response(body, { status, headers: { 'content-type': 'application/json' } });
    if (String(address).includes('/logout')) return new Promise((resolve) => (answer = () => resolve(ok(null, 204))));
    return Promise.resolve(ok(JSON.stringify(session(JSON.parse(String(init?.body)).email)), 200));
  });
  await signIn('amina@example.com');
});
afterEach(() => jest.restoreAllMocks());

test('signing out is over once the phone has forgotten the session, and does not wait for the server', async () => {
  const seen: (string | null)[] = [];
  const stop = api.onUserChange((userId) => void seen.push(userId));
  await api.signOut();
  expect(seen).toEqual([null]); // the app was told before that
  expect(await api.getUserId()).toBeNull();
  await new Promise(setImmediate);
  expect(fetch).toHaveBeenLastCalledWith(expect.stringContaining('/logout?scope=local'), expect.anything());
  stop();
  answer();
});

test('whoever signs in before the server has answered gets their phone on the list at once', async () => {
  const phone = { isStandIn: false, permission: async () => 'on', address: async () => 'ExponentPushToken[test]' };
  jest.mocked(messages.getPhone).mockReturnValue(phone as unknown as ReturnType<typeof messages.getPhone>);
  void whileLeaving(api.signOut);
  while ((await api.getUserId()) !== null);
  await signIn('kareem@example.com');
  await syncThisPhone();
  expect(messages.savePhone).toHaveBeenCalledWith('ExponentPushToken[test]');
  answer();
  await new Promise(setImmediate);
  expect(await api.getUserId()).toBe('user-2');
});

test('a session has ended when the server will not renew it, and not when someone else signed in meanwhile', async () => {
  const refused = new Response('{"code":"PT401","message":"made up"}', { status: 401, headers: { 'content-type': 'application/json' } });
  jest.mocked(fetch).mockImplementation(async () => refused.clone());
  const renew = jest.spyOn(supabase.auth, 'refreshSession');
  const nobody = { user: null, session: null };
  renew.mockResolvedValue({ data: nobody, error: new AuthApiError('made up', 400, 'session_not_found') });
  await expect(api.getMe('user-1')).rejects.toBeInstanceOf(SessionEnded);
  renew.mockResolvedValue({ data: nobody, error: new AuthRefreshDiscardedError() });
  await expect(api.getMe('user-1')).rejects.toMatchObject({ code: 'PT401' });
});
