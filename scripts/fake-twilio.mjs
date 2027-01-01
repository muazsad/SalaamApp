// Stands in for Twilio on this computer. It speaks the same language and keeps what it is sent, so that texts can be
// tried out without one ever leaving. `npm run texts:test` starts it, and also makes it misbehave.
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

// Also in supabase/functions/.env. See fake-push.mjs for why it is this low.
export const FAKE_TWILIO_PORT = 18331;

const NORMAL = {
  /** normal, hang_up, take_then_hang_up, busy (503), too_many (429), no_json or no_access. */
  mode: 'normal',
  /** The same for when the list is asked for. */
  list: 'normal',
  /** By phone number: the error code that Twilio gives at once. */
  errors: {},
};

export function startFakeTwilio(port = FAKE_TWILIO_PORT) {
  let behaviour = NORMAL;
  let requests = [];
  let texts = []; // newest first

  async function answer(request, response) {
    const { pathname, searchParams } = new URL(request.url, 'http://localhost');
    const say = (status, body) => {
      response.writeHead(status, { 'content-type': 'application/json' });
      response.end(typeof body === 'string' ? body : JSON.stringify(body));
    };
    const sent = await new Promise((resolve) => {
      let read = '';
      request.setEncoding('utf8').on('data', (part) => (read += part)).on('end', () => resolve(read));
    });
    if (pathname === '/test') {
      if (request.method === 'PUT') [behaviour, requests, texts] = [{ ...NORMAL, ...JSON.parse(sent || '{}') }, [], []];
      if (request.method === 'PATCH') behaviour = { ...behaviour, ...JSON.parse(sent) };
      return say(200, { requests, texts });
    }
    if (!/^\/2010-04-01\/Accounts\/[^/]+\/Messages\.json$/.test(pathname)) return say(404, { code: 20404 });

    const isSend = request.method === 'POST';
    requests.push({ method: request.method, path: pathname, authorization: request.headers.authorization ?? null });
    const mode = isSend ? behaviour.mode : behaviour.list;
    if (mode === 'hang_up') return request.socket.destroy();
    if (mode === 'busy') return say(503, 'Service Unavailable');
    if (mode === 'too_many') return say(429, { code: 20429 });
    if (mode === 'no_access') return say(401, { code: 20003 });
    if (mode === 'no_json') return say(200, '<html>Oops</html>');
    if (!isSend) return say(200, { messages: texts.filter(({ to }) => to === searchParams.get('To')) });

    const { To: to, Body: body, MessagingServiceSid: service, StatusCallback: callback, ValidityPeriod: valid } = Object.fromEntries(new URLSearchParams(sent));
    if (!to || !body || !service || body.length > 1600) return say(400, { code: 21602 });
    const code = behaviour.errors[to];
    if (code) return say(400, { code, message: `The number ${to} was refused` });
    const text = { sid: `SM-${Date.now()}-${texts.length + 1}`, to, body, service, callback, valid: Number(valid), status: 'accepted', date_created: new Date().toUTCString() };
    texts = [text, ...texts];
    if (mode === 'take_then_hang_up') return request.socket.destroy();
    return say(201, text);
  }

  const server = createServer((request, response) => {
    answer(request, response).catch(() => response.destroyed || response.writeHead(400).end());
  });
  return new Promise((resolve, reject) => server.once('error', reject).listen(port, () => resolve(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await startFakeTwilio();
  console.log(`The stand-in for Twilio is ready: http://localhost:${FAKE_TWILIO_PORT}`);
}
