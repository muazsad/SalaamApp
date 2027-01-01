// The settings of texting on the server (section 23 of docs/SPEC.md). There is no default for any of them, so without
// them nothing is sent. Nobody puts a value of one in a log: what is missing is named, and no more. It imports nothing.

type Get = (name: string) => string | undefined;

export type TextSettings = {
  /** Where texts are sent: Twilio, or the stand-in on the same computer. */
  address: string;
  account: string;
  key: string;
  secret: string;
  /** Twilio's number for the group of phone numbers that the school sends from. */
  service: string;
  /** Where Twilio tells what became of a text. */
  repliesUrl: string;
};

const TWILIO = 'https://api.twilio.com';
const THIS_COMPUTER = ['host.docker.internal', 'localhost', '127.0.0.1'];

/** Only the local stack is reached without https. */
const isLocal = (databaseUrl: string): boolean => databaseUrl.startsWith('http://');

/**
 * Everything that sending needs, or the names of what is missing or not allowed here. A local database may only send to a
 * stand-in on the same computer. A hosted one may only send to Twilio, and only when TEXTING_FOR names that very database:
 * otherwise settings that somebody copies to another project would text real parents from there.
 */
export function textSettings(get: Get, databaseUrl: string): { settings: TextSettings } | { missing: string[] } {
  const value = (name: string) => get(name)?.trim() ?? '';
  const missing = ['TWILIO_ACCOUNT_SID', 'TWILIO_API_KEY', 'TWILIO_API_SECRET', 'TWILIO_MESSAGING_SERVICE_SID'].filter((name) => value(name) === '');

  const address = urlOf(value('TEXT_SERVICE_URL'));
  if (address === null || !(isLocal(databaseUrl) ? address.protocol === 'http:' && THIS_COMPUTER.includes(address.hostname) : address.origin === TWILIO)) {
    missing.push('TEXT_SERVICE_URL');
  }
  const here = urlOf(databaseUrl);
  if (here === null || urlOf(value('TEXTING_FOR'))?.origin !== here.origin) missing.push('TEXTING_FOR');
  const replies = repliesUrl(get, databaseUrl);
  if (replies === null) missing.push('TEXT_REPLIES_URL');

  if (missing.length > 0 || address === null || replies === null) return { missing };
  return {
    settings: {
      address: address.origin,
      account: value('TWILIO_ACCOUNT_SID'),
      key: value('TWILIO_API_KEY'),
      secret: value('TWILIO_API_SECRET'),
      service: value('TWILIO_MESSAGING_SERVICE_SID'),
      repliesUrl: replies,
    },
  };
}

/** The address of text-replies as Twilio knows it. The signature is made over it, so it has to be exact. */
export function repliesUrl(get: Get, databaseUrl: string): string | null {
  const url = urlOf(get('TEXT_REPLIES_URL')?.trim() ?? '');
  if (url === null || url.search !== '' || url.hash !== '' || (!isLocal(databaseUrl) && url.protocol !== 'https:')) return null;
  return url.href;
}

const urlOf = (text: string): URL | null => (URL.canParse(text) ? new URL(text) : null);
