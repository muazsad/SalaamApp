// Talks to Twilio: https://www.twilio.com/docs/messaging/api/message-resource
// What it says is turned into one of a few outcomes. Nothing here knows about the database, and nothing here is logged:
// what Twilio answers holds the phone number and the words.
import type { TextSettings } from '../_shared/text-settings.ts';

export type Text = { id: number; to: string; body: string };

export type Outcome =
  /** Twilio took it. */
  | { status: 'accepted'; sid: string }
  /** Twilio did not take it. Final means that trying again cannot help. */
  | { status: 'refused'; why: string; final: boolean }
  /** No answer, or none that can be read. Twilio may have taken it. */
  | { status: 'unknown'; why: string };

export type TextService = {
  send: (text: Text) => Promise<Outcome>;
  /** Twilio's number for a text that it took since then, null when it has none, or "unknown" when it cannot say now. */
  find: (text: Text, since: Date) => Promise<{ sid: string } | null | 'unknown'>;
};

const WAIT_MS = 10_000;
/** After this long the phone company drops it. An alert that comes hours late does more harm than good. */
const VALID_FOR_SECONDS = 4 * 3600;
const OPTED_OUT = 21610;
/** What Twilio says with 400 although it can be different next time: too many at once. */
const TOO_MANY = [20429, 21611, 14107];

export function twilio({ address, account, key, secret, service, repliesUrl }: TextSettings, waitMs = WAIT_MS): TextService {
  const url = `${address}/2010-04-01/Accounts/${encodeURIComponent(account)}/Messages.json`;
  const authorization = `Basic ${btoa(`${key}:${secret}`)}`;

  async function ask(to: string, body?: URLSearchParams): Promise<{ status: number; answer: unknown } | null> {
    try {
      const response = await fetch(to, {
        method: body ? 'POST' : 'GET',
        headers: { authorization, accept: 'application/json', ...(body && { 'content-type': 'application/x-www-form-urlencoded' }) },
        body: body?.toString(),
        redirect: 'error', // a stand-in must not be able to pass anything on
        signal: AbortSignal.timeout(waitMs),
      });
      return { status: response.status, answer: await response.json().catch(() => null) };
    } catch {
      return null;
    }
  }

  async function send({ id, to, body }: Text): Promise<Outcome> {
    const got = await ask(
      url,
      new URLSearchParams({ To: to, MessagingServiceSid: service, Body: body, StatusCallback: `${repliesUrl}?text=${id}`, ValidityPeriod: String(VALID_FOR_SECONDS) }),
    );
    if (got === null) return { status: 'unknown', why: 'no_answer' };
    const { status, answer } = got;
    if (status >= 200 && status < 300) {
      const sid = field(answer, 'sid');
      return typeof sid === 'string' && sid !== '' ? { status: 'accepted', sid } : { status: 'unknown', why: 'bad_answer' };
    }
    if (status >= 500) return { status: 'unknown', why: `http_${status}` };
    const code = field(answer, 'code');
    if (code === OPTED_OUT) return { status: 'refused', why: 'opted_out', final: true };
    const why = typeof code === 'number' ? `twilio_${code}` : `http_${status}`;
    // Anything but 400 is about the account or about how much is sent, and not about this number.
    return { status: 'refused', why, final: status === 400 && typeof code === 'number' && !TOO_MANY.includes(code) };
  }

  async function find({ to, body }: Text, since: Date): Promise<{ sid: string } | null | 'unknown'> {
    // The newest come first. Asking by day would leave out what is still waiting at Twilio, which has no such day yet.
    const got = await ask(`${url}?${new URLSearchParams({ To: to, PageSize: '200' })}`);
    const messages = got?.status === 200 ? field(got.answer, 'messages') : undefined;
    if (!Array.isArray(messages)) return 'unknown';
    const same = messages.find(
      (one: unknown) =>
        field(one, 'body') === body &&
        field(one, 'to') === to &&
        !['failed', 'undelivered', 'canceled'].includes(String(field(one, 'status'))) &&
        Date.parse(String(field(one, 'date_created'))) >= Math.floor(since.getTime() / 60_000) * 60_000 - 60_000,
    );
    const sid = field(same, 'sid');
    return typeof sid === 'string' ? { sid } : null;
  }

  return { send, find };
}

function field(value: unknown, name: string): unknown {
  return typeof value === 'object' && value !== null && Object.hasOwn(value, name) ? (value as Record<string, unknown>)[name] : undefined;
}
