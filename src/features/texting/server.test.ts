// The two switches on the server, how the sender talks to Twilio, and Twilio's signature. Twilio itself is made up here.
import { textSettings, type TextSettings } from '../../../supabase/functions/_shared/text-settings';
import { twilio } from '../../../supabase/functions/send-texts/twilio';
import { isSigned, signatureOf } from '../../../supabase/functions/text-replies/signature';

const LOCAL = 'http://kong:8000';
const HOSTED = 'https://abc.supabase.co';
const STAND_IN = 'http://host.docker.internal:18331';
const TWILIO = 'https://api.twilio.com';
const REAL = {
  TEXT_SERVICE_URL: TWILIO,
  TEXTING_FOR: HOSTED,
  TWILIO_ACCOUNT_SID: 'made-up-account',
  TWILIO_API_KEY: 'made-up-key',
  TWILIO_API_SECRET: 'made-up-secret',
  TWILIO_MESSAGING_SERVICE_SID: 'made-up-service',
  TEXT_REPLIES_URL: `${HOSTED}/functions/v1/text-replies`,
};
const OURS = { ...REAL, TEXT_SERVICE_URL: STAND_IN, TEXTING_FOR: LOCAL, TEXT_REPLIES_URL: 'http://127.0.0.1:54321/functions/v1/text-replies' };
const read = (env: Partial<typeof REAL>, database: string) => textSettings((name) => (env as Record<string, string | undefined>)[name], database);

describe('the settings on the server', () => {
  test('with all of them it may start', () => {
    expect(read(REAL, HOSTED)).toEqual({ settings: { address: TWILIO, account: 'made-up-account', key: 'made-up-key', secret: 'made-up-secret', service: 'made-up-service', repliesUrl: REAL.TEXT_REPLIES_URL } });
    expect(read(OURS, LOCAL)).toMatchObject({ settings: { address: STAND_IN } });
  });

  test('without any, it names what is missing', () => {
    const { missing } = read({}, HOSTED) as { missing: string[] };
    expect(missing.sort()).toEqual(Object.keys(REAL).sort());
  });

  test.each(Object.keys(REAL) as (keyof typeof REAL)[])('without %s it does not start', (name) => {
    for (const nothing of [undefined, '', '  ']) expect(read({ ...REAL, [name]: nothing }, HOSTED)).toEqual({ missing: [name] });
  });

  test.each([
    ['a local copy with the real settings', { ...OURS, TEXT_SERVICE_URL: TWILIO }, LOCAL],
    ['a local copy that leaves out https', { ...OURS, TEXT_SERVICE_URL: 'http://api.twilio.com' }, LOCAL],
    ['a local copy, to any other computer', { ...OURS, TEXT_SERVICE_URL: 'http://192.168.1.20:18331' }, LOCAL],
    ['a local copy, to a name that only looks local', { ...OURS, TEXT_SERVICE_URL: 'http://localhost.example.com' }, LOCAL],
    ['a local copy, with the stand-in as a user name', { ...OURS, TEXT_SERVICE_URL: 'http://localhost@api.twilio.com' }, LOCAL],
    ['a hosted project, to a stand-in', { ...REAL, TEXT_SERVICE_URL: STAND_IN }, HOSTED],
    ['a hosted project, to a name that only looks like Twilio', { ...REAL, TEXT_SERVICE_URL: 'https://api.twilio.com.example.com' }, HOSTED],
  ])('%s does not start', (_, env, database) => expect(read(env, database)).toEqual({ missing: ['TEXT_SERVICE_URL'] }));

  test('the settings of one project do nothing in another, such as the test site', () => {
    expect(read(REAL, 'https://test-site.supabase.co')).toEqual({ missing: ['TEXTING_FOR'] });
    expect(read(REAL, '')).toMatchObject({ missing: expect.arrayContaining(['TEXTING_FOR']) });
    expect(read(REAL, LOCAL)).toEqual({ missing: ['TEXT_SERVICE_URL', 'TEXTING_FOR'] });
  });

  test('Twilio reports only over https, and to an address without anything added', () => {
    for (const url of [REAL.TEXT_REPLIES_URL.replace('https', 'http'), `${REAL.TEXT_REPLIES_URL}?a=1`, 'nonsense']) {
      expect(read({ ...REAL, TEXT_REPLIES_URL: url }, HOSTED)).toEqual({ missing: ['TEXT_REPLIES_URL'] });
    }
  });
});

describe('sending', () => {
  const settings: TextSettings = { address: STAND_IN, account: 'made/up account', key: 'key', secret: 'secret', service: 'made-up-service', repliesUrl: OURS.TEXT_REPLIES_URL };
  const service = twilio(settings);
  const text = { id: 7, to: '+14135550101', body: 'Salaam Institute: Yusuf & Musa + 1' };
  const server = jest.fn<Promise<Response>, [string, RequestInit]>();
  const says = (status: number, body: unknown) => server.mockImplementation(async () => ({ ok: status < 300, status, json: async () => body }) as Response);
  const realFetch = globalThis.fetch;
  beforeEach(() => {
    server.mockReset();
    globalThis.fetch = server as unknown as typeof fetch;
  });
  afterAll(() => void (globalThis.fetch = realFetch));

  test('asks Twilio as its documentation says, and never follows it elsewhere', async () => {
    says(201, { sid: 'SM1', status: 'accepted' });
    expect(await service.send(text)).toEqual({ status: 'accepted', sid: 'SM1' });
    const [[url, { method, headers, body, redirect }]] = server.mock.calls;
    expect([url, method, redirect]).toEqual([`${STAND_IN}/2010-04-01/Accounts/made%2Fup%20account/Messages.json`, 'POST', 'error']);
    expect(headers).toMatchObject({ authorization: `Basic ${btoa('key:secret')}`, 'content-type': 'application/x-www-form-urlencoded' });
    expect(Object.fromEntries(new URLSearchParams(String(body)))).toEqual({
      To: text.to,
      MessagingServiceSid: 'made-up-service',
      Body: text.body,
      StatusCallback: `${OURS.TEXT_REPLIES_URL}?text=7`,
      ValidityPeriod: '14400',
    });
  });

  test.each([
    ['the number has opted out', 400, { code: 21610 }, { status: 'refused', why: 'opted_out', final: true }],
    ['it cannot get texts', 400, { code: 21614 }, { status: 'refused', why: 'twilio_21614', final: true }],
    ['too many at once', 429, { code: 20429 }, { status: 'refused', why: 'twilio_20429', final: false }],
    ['the queue is full', 400, { code: 21611 }, { status: 'refused', why: 'twilio_21611', final: false }],
    ['the key is wrong', 401, { code: 20003 }, { status: 'refused', why: 'twilio_20003', final: false }],
    ['a refusal without a reason', 400, null, { status: 'refused', why: 'http_400', final: false }],
    ['Twilio is down, and may have taken it', 503, null, { status: 'unknown', why: 'http_503' }],
    ['an answer without a number', 200, '<html>', { status: 'unknown', why: 'bad_answer' }],
  ])('%s', async (_, status, body, outcome) => {
    says(status, body);
    expect(await service.send(text)).toEqual(outcome);
  });

  test('no answer at all', async () => {
    server.mockRejectedValue(new Error('timeout'));
    expect(await service.send(text)).toEqual({ status: 'unknown', why: 'no_answer' });
    expect(await service.find(text, new Date())).toBe('unknown');
  });

  describe('looking for one that may have gone', () => {
    const since = new Date('2027-01-06T14:00:30Z');
    const taken = { sid: 'SM2', to: text.to, body: text.body, status: 'sent', date_created: 'Wed, 06 Jan 2027 14:00:31 +0000' };
    test.each([
      ['the same one', taken, { sid: 'SM2' }],
      ['one from an earlier alert today', { ...taken, date_created: 'Wed, 06 Jan 2027 13:58:00 +0000' }, null],
      ['other words', { ...taken, body: 'Salaam Institute: something else' }, null],
      ['one that failed', { ...taken, status: 'undelivered' }, null],
      ['another number', { ...taken, to: '+14135550102' }, null],
    ])('%s', async (_, message, found) => {
      says(200, { messages: [message] });
      expect(await service.find(text, since)).toEqual(found);
      expect(server.mock.calls[0]).toEqual([`${STAND_IN}/2010-04-01/Accounts/made%2Fup%20account/Messages.json?To=%2B14135550101&PageSize=200`, expect.objectContaining({ method: 'GET' })]);
    });
    test('a list that cannot be read is not an empty one', async () => {
      for (const [status, body] of [[503, null], [401, { code: 20003 }], [200, {}]] as const) {
        says(status, body);
        expect(await service.find(text, since)).toBe('unknown');
      }
    });
  });
});

describe("Twilio's signature", () => {
  const url = 'https://mycompany.com/myapp.php?foo=1&bar=2';
  const fields = { CallSid: 'CA1234567890ABCDE', Caller: '+14158675309', Digits: '1234', From: '+14158675309', To: '+18005551212' };
  // The example that Twilio's own packages are tested with, for the auth token 12345.
  const SIGNED = 'RSOYDt4T1cUTdK1PDd93/VVr8B8=';
  const form = (more: Record<string, string> = {}) => new URLSearchParams({ ...fields, ...more });

  test('is the one from their example, in whatever order the fields come', async () => {
    expect(await signatureOf('12345', url, form())).toBe(SIGNED);
    expect(await signatureOf('12345', url, new URLSearchParams(Object.entries(fields).reverse()))).toBe(SIGNED);
    expect(await isSigned('12345', url, form(), SIGNED)).toBe(true);
  });

  test.each([
    ['another token', '12346', url, form(), SIGNED],
    ['another address', '12345', `${url}3`, form(), SIGNED],
    ['another value', '12345', url, form({ From: '+14158675310' }), SIGNED],
    ['a field too many', '12345', url, form({ Body: 'STOP' }), SIGNED],
    ['another signature', '12345', url, form(), SIGNED.replace('R', 'r')],
    ['the beginning of the right one', '12345', url, form(), SIGNED.slice(0, 10)],
    ['no signature', '12345', url, form(), null],
    ['an empty one', '12345', url, form(), ''],
  ])('%s is refused', async (_, token, address, params, signature) => expect(await isSigned(token, address, params, signature)).toBe(false));

  test('without a token on the server nothing is right, not even what is signed with an empty one', async () => {
    for (const token of [undefined, '']) expect(await isSigned(token, url, form(), SIGNED)).toBe(false);
  });
});
