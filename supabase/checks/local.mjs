// For the checks in this folder: the running local stack, and its test inbox.
import { execFileSync } from 'node:child_process';

import { reloadEmailTemplate } from '../../scripts/reload-email-template.mjs';

const status = JSON.parse(execFileSync('npx', ['supabase', 'status', '--output', 'json'], { encoding: 'utf8' }));
export const url = status.API_URL;
export const secretKey = status.SECRET_KEY;
await reloadEmailTemplate(url);

/** Calls the server the way a stranger can: with nothing but the app's public key. */
export async function ask(path, body, token, method = body ? 'POST' : 'GET') {
  const response = await fetch(`${url}${path}`, {
    method,
    headers: {
      apikey: status.PUBLISHABLE_KEY,
      'content-type': 'application/json',
      ...(token && { authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: text === '' ? null : JSON.parse(text) };
}

const inbox = async (path) => (await fetch(`${status.MAILPIT_URL}/api/v1/${path}`)).json();

/** The newest email to this address that came after the given moment. Waits up to 10 seconds. */
export async function emailTo(address, after) {
  for (let tries = 0; tries < 50; tries++) {
    const { messages } = await inbox(`search?query=${encodeURIComponent(`to:${address}`)}`);
    const found = messages.find(({ Created }) => new Date(Created) >= after);
    if (found) return inbox(`message/${found.ID}`);
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`No email came for ${address}.`);
}

/** Signs in with an emailed code, as the app does. */
export async function signIn(email) {
  const send = () => ask('/auth/v1/otp', { email, create_user: false });
  let asked = new Date();
  let sent = await send();
  if (sent.status === 429) { // one address gets one email a second
    await new Promise((resolve) => setTimeout(resolve, 1100));
    asked = new Date();
    sent = await send();
  }
  if (sent.status !== 200) throw new Error(`No code was sent: ${JSON.stringify(sent.body)}`);
  const message = await emailTo(email, asked);
  const code = /\b\d{6}\b/.exec(message.Text)?.[0];
  return { message, code, answer: await ask('/auth/v1/verify', { email, token: code, type: 'email' }) };
}
