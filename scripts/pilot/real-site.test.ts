import { problemWith, signUpsAreClosed, siteSettings } from './real-site';

const { readFileSync } = jest.requireActual<{ readFileSync: (file: string, as: 'utf8') => string }>('node:fs');
const TEST = (JSON.parse(readFileSync('supabase/test-site/project.json', 'utf8')) as { url: string }).url;
const right = { url: 'https://abcdefghijklmnopqrst.supabase.co', key: 'sb_publishable_made-up', site: 'https://controlpad-school.vercel.app' };

describe('the web version for the school', () => {
  test('is made for its own database', () => expect(problemWith(right, TEST)).toBeNull());

  test.each([
    ['without an address', { url: undefined }, /all three/],
    ['for the test database', { url: TEST }, /test database/],
    ['for the old website', { url: 'https://gzclkrryiqtbeeqsnuxk.supabase.co' }, /old website/],
    ['for the local database', { url: 'http://127.0.0.1:54321' }, /--url/],
    ['with something after the address', { url: `${right.url}/rest/v1` }, /--url/],
    ['with a secret key', { key: 'sb_secret_made-up' }, /never be in a website/],
    ['with an old service key', { key: 'eyJhbGciOi' }, /never be in a website/],
    ['with a site that is not https', { site: 'http://school.example.com' }, /--site/],
  ])('is not made %s', (_, wrong, why) => expect(problemWith({ ...right, ...wrong }, TEST)).toMatch(why));

  test('is not made while strangers can make an account', () => {
    expect(signUpsAreClosed({ disable_signup: true })).toBe(true);
    for (const settings of [{ disable_signup: false }, {}, null, 'yes']) expect(signUpsAreClosed(settings)).toBe(false);
  });

  test('leads every address to the app, and stays out of search engines and of other pages', () => {
    const vercel = JSON.parse(readFileSync('vercel.json', 'utf8')) as Parameters<typeof siteSettings>[0];
    const settings = siteSettings(vercel);
    expect(settings.rewrites).toEqual(vercel.rewrites);
    expect(settings.headers[0].headers.map(({ key }) => key)).toEqual(['X-Robots-Tag', 'X-Frame-Options']);
    expect(settings).not.toHaveProperty('buildCommand'); // that one is for the test site
  });
});

// Two files hold the sign-in settings: one for the local database, and one with only what the school's project needs.
describe('the sign-in settings of the school', () => {
  type Auth = { enable_signup: boolean; enable_anonymous_sign_ins: boolean; email: { otp_length: number; otp_expiry: number; template: Record<string, { subject: string }> } };
  const read = (file: string) =>
    (JSON.parse(readFileSync(file, 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1')) as { auth: Auth }).auth;
  const [local, real] = [read('supabase/config.jsonc'), read('supabase/real/supabase/config.jsonc')];

  test('are those that everything is tested with', () => {
    expect(real.enable_signup).toBe(false);
    for (const auth of [local, real]) {
      expect(auth).toMatchObject({ enable_signup: false, enable_anonymous_sign_ins: false });
      expect(auth.email.otp_length).toBe(local.email.otp_length);
      expect(auth.email.otp_expiry).toBe(local.email.otp_expiry);
      for (const name of ['magic_link', 'confirmation']) expect(auth.email.template[name].subject).toBe(local.email.template[name].subject);
    }
  });
  test('send the same email', () =>
    expect(readFileSync('supabase/real/supabase/templates/code.html', 'utf8')).toBe(readFileSync('supabase/templates/code.html', 'utf8')));
  test('hold no address of this computer, and nothing else', () => {
    const text = readFileSync('supabase/real/supabase/config.jsonc', 'utf8');
    expect(text).not.toMatch(/127\.0\.0\.1|localhost|env\(/);
    expect(Object.keys(real).sort()).toEqual(['email', 'enable_anonymous_sign_ins', 'enable_signup']);
  });
});
