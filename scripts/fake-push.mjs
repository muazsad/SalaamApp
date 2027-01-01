// Stands in for Expo's push service on this computer. It speaks the same language, keeps what it is
// sent, and shows it on a page, so that messages can be tried out without anything reaching a phone.
// `npm run phone` starts it, and so does `npm run messages:test`, which also makes it misbehave.
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

// Also in supabase/functions/.env. Below 32768, because a computer gives higher ports to its own outgoing
// connections, and the stand-in cannot start while one of them has its port.
export const FAKE_PUSH_PORT = 18330;

const KEPT = 500;
const NORMAL = {
  /** normal, slow, hang_up, take_then_hang_up, busy (503), too_many (429), no_json, too_few or no_access. */
  mode: 'normal',
  /** How long "slow" waits before it answers. */
  wait: 0,
  /** By phone: the error Expo gives at once. */
  tickets: {},
  /** By phone: the error Expo gives when asked later, or "unknown" when it has no answer yet. */
  receipts: {},
  /** Phones that make Expo refuse the whole request. */
  spoils: [],
};

export function startFakePush(port = FAKE_PUSH_PORT) {
  let behaviour = NORMAL;
  let requests = [];
  let messages = []; // newest first
  let tickets = new Map();
  let lastTicket = 0;

  const refuse = (code, status = 400) => ({ status, body: { errors: [{ code, message: `Refused: ${code}` }] } });

  function send(sent) {
    if (!Array.isArray(sent) || sent.length === 0) return refuse('VALIDATION_ERROR');
    if (sent.length > 100) return refuse('PUSH_TOO_MANY_NOTIFICATIONS');
    if (sent.some(({ to }) => !/^Expo(nent)?PushToken\[.+\]$/.test(to))) return refuse('VALIDATION_ERROR');
    if (sent.some(({ to }) => behaviour.spoils.includes(to))) return refuse('PUSH_TOO_MANY_EXPERIENCE_IDS');
    const data = sent.map((message) => {
      const { to } = message;
      const tooBig = Buffer.byteLength(JSON.stringify(message)) > 4096;
      const error = tooBig ? 'MessageTooBig' : behaviour.tickets[to];
      if (error) return { status: 'error', message: `"${to}" was refused`, details: { error } };
      const id = `ticket-${Date.now()}-${(lastTicket += 1)}`;
      tickets.set(id, to);
      messages = [{ ...message, at: new Date().toISOString() }, ...messages].slice(0, KEPT);
      return { status: 'ok', id };
    });
    if (behaviour.mode === 'too_few') data.pop();
    return { status: 200, body: { data } };
  }

  function receipts({ ids }) {
    if (!Array.isArray(ids)) return refuse('VALIDATION_ERROR');
    if (ids.length > 1000) return refuse('PUSH_TOO_MANY_RECEIPTS');
    const data = {};
    for (const id of ids) {
      if (!tickets.has(id)) continue;
      const error = behaviour.receipts[tickets.get(id)];
      if (error !== 'unknown') data[id] = error ? { status: 'error', message: 'Not delivered', details: { error } } : { status: 'ok' };
    }
    return { status: 200, body: { data } };
  }

  async function answer(request, response) {
    const { pathname } = new URL(request.url, 'http://localhost');
    const say = (status, body, type = 'application/json') => {
      response.writeHead(status, { 'content-type': `${type}; charset=utf-8` });
      response.end(type === 'application/json' ? JSON.stringify(body) : body);
    };
    if (request.method === 'GET' && pathname === '/') return say(200, page(messages, appFor(request.headers)), 'text/html');
    if (request.method === 'GET' && pathname === '/test') return say(200, { requests, messages });
    const text = await new Promise((resolve) => {
      let read = '';
      request.setEncoding('utf8').on('data', (part) => (read += part)).on('end', () => resolve(read));
    });
    const body = text === '' ? {} : JSON.parse(text);
    if (request.method === 'PUT' && pathname === '/test') {
      [behaviour, requests, messages, tickets] = [{ ...NORMAL, ...body }, [], [], new Map()];
      return say(200, {});
    }
    if (request.method === 'PATCH' && pathname === '/test') {
      behaviour = { ...behaviour, ...body };
      return say(200, {});
    }
    const isSend = pathname === '/--/api/v2/push/send';
    if (request.method !== 'POST' || !(isSend || pathname === '/--/api/v2/push/getReceipts')) return say(404, {});

    requests.push({ path: pathname, size: isSend ? body.length : body.ids?.length, authorization: request.headers.authorization ?? null });
    const { mode, wait } = behaviour;
    if (mode === 'hang_up') return request.socket.destroy();
    if (mode === 'busy') return say(503, 'Service Unavailable', 'text/plain');
    if (mode === 'too_many') return say(429, refuse('TOO_MANY_REQUESTS').body);
    if (mode === 'no_access') return say(401, refuse('UNAUTHORIZED').body);
    if (mode === 'no_json') return say(200, '<html>Oops</html>', 'text/html');
    const { status, body: result } = isSend ? send(body) : receipts(body);
    if (mode === 'take_then_hang_up') return request.socket.destroy();
    if (mode === 'slow') await new Promise((resolve) => setTimeout(resolve, wait));
    return say(status, result);
  }

  const server = createServer((request, response) => {
    answer(request, response).catch(() => response.destroyed || response.writeHead(400).end());
  });
  return new Promise((resolve, reject) => server.once('error', reject).listen(port, () => resolve(server)));
}

const escape = (text) => String(text).replace(/[&<>"]/g, (letter) => `&#${letter.charCodeAt(0)};`);

/** Where a tap on the message leads, as in features/messages/open.ts. */
const pathOf = ({ open, child, day, message }) =>
  open === 'day' ? `/parent/record?child=${child}&day=${day}&message=${message}` : `/${{ announcements: 'parent/record', reports: 'staff/summary', attendance: 'staff/students' }[open]}?message=${message}`;

/** Where the app runs for whoever looks at the page: in Expo Go on a phone, and in the browser on a computer. */
function appFor({ host = 'localhost', 'user-agent': browser = '' }) {
  const { hostname } = new URL(`http://${host}`);
  return /iPhone|iPad|Android/.test(browser) ? `exp://${hostname}:8081/--` : `http://${hostname}:8081`;
}

const page = (messages, app) => `<!doctype html>
<html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="refresh" content="5">
<title>Messages to phones</title>
<style>body{font:16px/1.4 system-ui,sans-serif;max-width:40rem;margin:auto;padding:16px;background:#f1f4f8;color:#1b2333}
article{background:#fff;border:1px solid #d3dae5;border-radius:10px;padding:12px;margin:12px 0}h2{font-size:17px;margin:0 0 4px}
p{margin:0;white-space:pre-line}small{color:#4f596e}a{color:#213f9e;display:inline-block;padding:12px 0}</style>
<h1>Messages to phones</h1>
<p>What the app would have sent to people's phones. This page is a stand-in: nothing leaves this computer. It loads again by itself.</p>
${messages.length === 0 ? '<article>No messages yet.</article>' : ''}
${messages
  .map(
    ({ to, title, body, data, at }) => `<article><h2>${escape(title)}</h2><p>${escape(body)}</p>
<small>${escape(new Date(at).toLocaleTimeString('en-US'))}, to phone ${escape(to.slice(-7, -1))}</small>
${data ? `<br><a href="${escape(app + pathOf(data))}">Open it in the app</a>` : ''}</article>`,
  )
  .join('')}</html>`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await startFakePush();
  console.log(`The stand-in for Expo's push service is ready: http://localhost:${FAKE_PUSH_PORT}`);
}
