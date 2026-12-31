// How the sender talks to Expo's push service, with the service made up.
import { expoPush, fitToPush, isPhone, pushAddress, type PushMessage } from '../../../supabase/functions/send-messages/push';

const LOCAL = 'http://kong:8000';
const HOSTED = 'https://abc.supabase.co';
const STAND_IN = 'http://host.docker.internal:18330';

test.each([
  ['a local database, to the stand-in', STAND_IN, LOCAL, STAND_IN],
  ['a local database, to the real service', 'https://exp.host', LOCAL, null],
  ['a local database, to the real service without https', 'http://exp.host', LOCAL, null],
  ['a local database, to any other computer', 'http://192.168.1.20:18330', LOCAL, null],
  ['a local database, to a name that only looks local', 'http://localhost.example.com', LOCAL, null],
  ['a local database, to an address with the stand-in as its user name', 'http://localhost@exp.host', LOCAL, null],
  ['a local database without a setting', undefined, LOCAL, null],
  ['a hosted project, to the real service', 'https://exp.host/', HOSTED, 'https://exp.host'],
  ['a hosted project, to a stand-in', STAND_IN, HOSTED, null],
  ['a hosted project, to anyone else', 'https://exp.host.example.com', HOSTED, null],
  ['a hosted project without a setting', '', HOSTED, null],
  ['nonsense', 'exp.host', HOSTED, null],
])('%s', (_, setting, database, address) => expect(pushAddress(setting, database)).toBe(address));

test('only what Expo can read counts as a phone', () => {
  expect(['ExponentPushToken[abc_1-2:3]', 'ExpoPushToken[abc]'].every(isPhone)).toBe(true);
  expect(['', 'abc', 'ExponentPushToken[]', 'ExponentPushToken[a b]', ' ExponentPushToken[abc]', 'ExponentPushToken[abc]\n[x]'].some(isPhone)).toBe(false);
});

test('a message that is too long for a phone is cut, and says where the rest is', () => {
  const short = 'Sabaq: An-Nisa 75. Good';
  expect(fitToPush(short)).toBe(short);
  for (const letter of ['a', 'ق', '😀', 'a😀ق ']) {
    const cut = fitToPush(letter.repeat(3000));
    const size = new TextEncoder().encode(cut).length;
    expect(size).toBeLessThanOrEqual(2500);
    expect(size).toBeGreaterThan(2480);
    expect(cut).toMatch(/…\nOpen the app to read the rest\.$/);
    expect(cut).not.toContain('\uFFFD');
    expect(new TextDecoder().decode(new TextEncoder().encode(cut))).toBe(cut); // no letter is cut in half
  }
});

describe('sending', () => {
  const push = expoPush({ address: STAND_IN });
  const messages = (count: number): PushMessage[] =>
    Array.from({ length: count }, (_, n) => ({ to: `ExponentPushToken[${n}]`, title: 'Test', body: 'Test', data: { message: n, open: 'attendance' } }));
  const server = jest.fn<Promise<Response>, [string, RequestInit]>();
  const sizes = () => server.mock.calls.map(([, { body }]) => (JSON.parse(String(body)) as unknown[]).length);
  const says = (status: number, body: unknown) => async () => ({ ok: status < 300, status, text: async () => JSON.stringify(body) }) as Response;
  const takesAll = async (_address: string, { body }: RequestInit) =>
    says(200, { data: (JSON.parse(String(body)) as PushMessage[]).map(({ to }) => ({ status: 'ok', id: `for ${to}` })) })();
  const realFetch = globalThis.fetch;
  beforeEach(() => {
    server.mockReset();
    globalThis.fetch = server as unknown as typeof fetch;
  });
  afterAll(() => void (globalThis.fetch = realFetch));

  test('250 messages go out in three requests, in order', async () => {
    server.mockImplementation(takesAll);
    const outcomes = await push.send(messages(250));
    expect(sizes()).toEqual([100, 100, 50]);
    expect(outcomes[249]).toEqual({ status: 'accepted', ticket: 'for ExponentPushToken[249]' });
  });

  test('each phone gets its own outcome, and only Expo’s own codes are passed on', async () => {
    server.mockImplementation(
      says(200, {
        data: [
          { status: 'ok', id: 'a' },
          { status: 'error', message: 'secret phone', details: { error: 'DeviceNotRegistered' } },
          { status: 'error', message: 'secret phone', details: { error: 'MessageRateExceeded' } },
          { status: 'error', message: 'secret phone', details: { error: 'secret phone' } },
          'nonsense',
        ],
      }),
    );
    expect(await push.send(messages(5))).toEqual([
      { status: 'accepted', ticket: 'a' },
      { status: 'gone' },
      { status: 'failed', why: 'MessageRateExceeded' },
      { status: 'failed', why: 'unknown' },
      { status: 'failed', why: 'unknown' },
    ]);
  });

  test('one message that spoils a request does not stop the others', async () => {
    server.mockImplementation(async (address, options) =>
      String(options.body).includes('[7]') ? says(400, { errors: [{ code: 'PUSH_TOO_MANY_EXPERIENCE_IDS' }] })() : takesAll(address, options),
    );
    const outcomes = await push.send(messages(40));
    expect(outcomes.filter(({ status }) => status === 'accepted')).toHaveLength(39);
    expect(outcomes[7]).toEqual({ status: 'failed', why: 'PUSH_TOO_MANY_EXPERIENCE_IDS' });
    expect(server.mock.calls.length).toBeLessThan(14);
  });

  test.each([
    ['busy', says(503, null), 'http_503'],
    ['asking to slow down', says(429, { errors: [{ code: 'TOO_MANY_REQUESTS' }] }), 'TOO_MANY_REQUESTS'],
    ['not letting us in', says(401, { errors: [{ code: 'UNAUTHORIZED' }] }), 'UNAUTHORIZED'],
    ['answering with too few tickets', says(200, { data: [{ status: 'ok', id: 'a' }] }), 'bad_answer'],
    ['answering with something else', says(200, 'hello'), 'bad_answer'],
    ['out of reach', () => Promise.reject(new TypeError('no connection')), 'unreachable'],
  ])('a service that is %s is asked once, and nothing counts as sent', async (_, answer, why) => {
    server.mockImplementation(answer);
    expect(await push.send(messages(3))).toEqual(Array(3).fill({ status: 'failed', why }));
    expect(server).toHaveBeenCalledTimes(1);
  });

  test('no request starts once the time is up', async () => {
    const late = expoPush({ address: STAND_IN, until: Date.now() - 1 });
    expect(await late.send(messages(1))).toEqual([{ status: 'failed', why: 'no_time' }]);
    expect((await late.receipts(['a'])).size).toBe(0);
    expect(server).not.toHaveBeenCalled();
  });

  test('the key for Expo goes with every request, and only when there is one', async () => {
    server.mockImplementation(takesAll);
    await expoPush({ address: STAND_IN, accessToken: 'made-up' }).send(messages(1));
    await push.send(messages(1));
    expect(server.mock.calls.map(([, { headers }]) => (headers as Record<string, string>).authorization)).toEqual(['Bearer made-up', undefined]);
  });

  test('a ticket that Expo does not know yet is left out of the answer', async () => {
    server.mockImplementation(says(200, { data: { a: { status: 'ok' }, b: { status: 'error', details: { error: 'DeviceNotRegistered' } } } }));
    expect([...(await push.receipts(['a', 'b', 'c']))]).toEqual([['a', null], ['b', 'DeviceNotRegistered']]);
  });
});
