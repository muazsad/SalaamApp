// Talks to Expo's push service: https://docs.expo.dev/push-notifications/sending-notifications/
// What it says about each phone is turned into one of a few outcomes. Nothing here knows about the
// database, and nothing here is ever logged but Expo's own error codes.
import type { MessageData } from '../_shared/messages.ts';

export const MOST_IN_ONE_REQUEST = 100;
const MOST_RECEIPTS_IN_ONE_REQUEST = 1000;
const WAIT_MS = 10_000;

export type PushMessage = { to: string; title: string; body: string; data: MessageData };

export type Outcome =
  /** Expo took it. The ticket is for asking later whether the phone got it. */
  | { status: 'accepted'; ticket: string }
  /** The app is no longer on this phone. */
  | { status: 'gone' }
  /** Not sent. The reason is one word, and trying again later may help. */
  | { status: 'failed'; why: string };

/** What became of a message that Expo took: null when the phone's own service has it, or the error. */
export type Receipts = Map<string, string | null>;

export type PushService = {
  send: (messages: readonly PushMessage[]) => Promise<Outcome[]>;
  receipts: (tickets: readonly string[]) => Promise<Receipts>;
};

export const GONE = 'DeviceNotRegistered';

// Where to send ------------------------------------------------------------------

const REAL_SERVICE = 'https://exp.host';
const THIS_COMPUTER = ['host.docker.internal', 'localhost', '127.0.0.1'];

/**
 * The address to send to, or null when it must not be used. A local database may only send to a
 * stand-in on the same computer, so nothing that is tried out there can ever reach a real phone. A
 * hosted project may only send to Expo. There is no default: without a setting nothing is sent.
 */
export function pushAddress(setting: string | undefined, databaseUrl: string): string | null {
  if (!setting || !URL.canParse(setting)) return null;
  const { origin, protocol, hostname } = new URL(setting);
  const isAllowed = isLocal(databaseUrl) ? protocol === 'http:' && THIS_COMPUTER.includes(hostname) : origin === REAL_SERVICE;
  return isAllowed ? origin : null;
}

/** Only the local stack is reached without https. */
export const isLocal = (databaseUrl: string): boolean => databaseUrl.startsWith('http://');

// What to send -------------------------------------------------------------------

/** The database takes any text as a phone, and one that Expo cannot read would spoil a whole request. */
export const isPhone = (token: string): boolean => /^Expo(nent)?PushToken\[[\w:-]+\]$/.test(token);

const MOST_BYTES = 2500; // Apple and Google take 4096 for everything together, and we need room for the rest
const READ_ON = '\nOpen the app to read the rest.';
const bytes = (text: string) => new TextEncoder().encode(text).length;

/** Five long notes, in Arabic letters for example, do not fit in a push message. The app shows all of it. */
export function fitToPush(body: string): string {
  if (bytes(body) <= MOST_BYTES) return body;
  let left = MOST_BYTES - bytes(READ_ON) - 3;
  let end = 0;
  for (const letter of body) {
    left -= bytes(letter);
    if (left < 0) break;
    end += letter.length;
  }
  return `${body.slice(0, end).trimEnd()}…${READ_ON}`;
}

// Sending -----------------------------------------------------------------------

type Settings = {
  address: string;
  /** Needed once "enhanced push security" is on in the Expo account. */
  accessToken?: string;
  /** No request starts after this moment, so that one run of the sender ends before the next begins. */
  until?: number;
  waitMs?: number;
};

export function expoPush({ address, accessToken, until = Infinity, waitMs = WAIT_MS }: Settings): PushService {
  /** The answer, or one word on why there is none. */
  async function ask(path: string, body: unknown): Promise<{ data: unknown } | { why: string; refused?: boolean }> {
    if (Date.now() > until) return { why: 'no_time' };
    try {
      const response = await fetch(`${address}/--/api/v2/push/${path}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
          ...(accessToken && { authorization: `Bearer ${accessToken}` }),
        },
        body: JSON.stringify(body),
        redirect: 'error', // a stand-in must not be able to pass anything on
        signal: AbortSignal.timeout(waitMs),
      });
      const answer = readJson(await response.text());
      if (response.ok) return answer === null ? { why: 'bad_answer' } : { data: field(answer, 'data') };
      const code = codeOf(first(field(answer, 'errors')), 'code') ?? `http_${response.status}`;
      const mayHelpToWait = [401, 403, 408, 429].includes(response.status) || response.status >= 500;
      return { why: code, refused: !mayHelpToWait };
    } catch {
      return { why: 'unreachable' }; // whether Expo took it is not known, so it is tried again
    }
  }

  async function send(messages: readonly PushMessage[]): Promise<Outcome[]> {
    if (messages.length === 0) return [];
    if (messages.length > MOST_IN_ONE_REQUEST) {
      return [...(await send(messages.slice(0, MOST_IN_ONE_REQUEST))), ...(await send(messages.slice(MOST_IN_ONE_REQUEST)))];
    }
    const answer = await ask(
      'send',
      messages.map((message) => ({
        ...message,
        body: fitToPush(message.body),
        sound: 'default',
        priority: 'high', // so that it also reaches a phone that is locked
        channelId: 'default',
        // If the same message is ever sent twice, it takes the place of the first one on the phone.
        collapseId: `message-${message.data.message}`,
        tag: `message-${message.data.message}`,
      })),
    );
    if ('why' in answer) {
      if (!answer.refused || messages.length === 1) return messages.map(() => ({ status: 'failed', why: answer.why }));
      // One message that Expo will not take makes it refuse the whole request. Halving it finds the
      // bad one, and everyone else still gets theirs.
      const half = Math.ceil(messages.length / 2);
      return [...(await send(messages.slice(0, half))), ...(await send(messages.slice(half)))];
    }
    const tickets = answer.data;
    // The tickets come in the order of the messages, so with one missing nobody knows whose is whose.
    if (!Array.isArray(tickets) || tickets.length !== messages.length) return messages.map(() => ({ status: 'failed', why: 'bad_answer' }));
    return tickets.map((ticket: unknown): Outcome => {
      const id = field(ticket, 'id');
      if (field(ticket, 'status') === 'ok' && typeof id === 'string') return { status: 'accepted', ticket: id };
      const why = errorOf(ticket);
      return why === GONE ? { status: 'gone' } : { status: 'failed', why };
    });
  }

  /** Leaves out the tickets that Expo does not know about yet, and all of them when it cannot be reached. */
  async function receipts(tickets: readonly string[]): Promise<Receipts> {
    const found: Receipts = new Map();
    for (let n = 0; n < tickets.length; n += MOST_RECEIPTS_IN_ONE_REQUEST) {
      const ids = tickets.slice(n, n + MOST_RECEIPTS_IN_ONE_REQUEST);
      const answer = await ask('getReceipts', { ids });
      if ('why' in answer) continue;
      for (const id of ids) {
        const receipt = field(answer.data, id);
        if (receipt !== undefined) found.set(id, field(receipt, 'status') === 'ok' ? null : errorOf(receipt));
      }
    }
    return found;
  }

  return { send, receipts };
}

function readJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null; // a web page, for example
  }
}
function field(value: unknown, name: string): unknown {
  return typeof value === 'object' && value !== null && Object.hasOwn(value, name) ? (value as Record<string, unknown>)[name] : undefined;
}
const first = (value: unknown): unknown => (Array.isArray(value) ? value[0] : undefined);

/** An error code of Expo's. Anything else, such as a sentence with a phone's address in it, is left out. */
function codeOf(value: unknown, name: string): string | null {
  const code = field(value, name);
  return typeof code === 'string' && /^\w{1,50}$/.test(code) ? code : null;
}
const errorOf = (answer: unknown): string => codeOf(field(answer, 'details'), 'error') ?? 'unknown';
