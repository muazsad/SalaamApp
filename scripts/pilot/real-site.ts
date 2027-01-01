// The rules for the web version that the school uses (section 24 of docs/SPEC.md).

export type RealSite = { url?: string; key?: string; site?: string };
type Vercel = { rewrites: unknown; headers: { source: string; headers: { key: string; value: string }[] }[] };

/** The database of the old website, which has nothing to do with this app. */
const OLD_WEBSITE = 'gzclkrryiqtbeeqsnuxk';

/** Why the site cannot be made for this database, or null. All three values are public. */
export function problemWith({ url, key, site }: RealSite, testDatabase: string): string | null {
  if (!url || !key || !site) return 'Give all three: --url, --key and --site.';
  const project = /^https:\/\/([a-z]{20})\.supabase\.co$/.exec(url)?.[1];
  if (!project) return '--url is the address of the project, such as https://abcdefghijklmnopqrst.supabase.co, with nothing after it.';
  if (url === testDatabase) return 'That is the test database, which everyone can sign in to. Use the address of the real one.';
  if (project === OLD_WEBSITE) return 'That is the database of the old website. Use the address of the new one.';
  if (/^sb_secret_|^eyJ/.test(key)) return '--key has to be the publishable key. The one you gave must never be in a website. If it starts with sb_secret_, make a new one and delete it, because this computer has written the command down.';
  if (!key.startsWith('sb_publishable_')) return '--key is the publishable key, which starts with sb_publishable_.';
  if (!/^https:\/\/[a-z0-9.-]+\.[a-z]+$/.test(site)) return '--site is the address that people open, such as https://controlpad-school.vercel.app, with nothing after it.';
  return null;
}

/** What the database says about itself to everyone. Nobody but an admin may make an account. */
export const signUpsAreClosed = (settings: unknown): boolean =>
  typeof settings === 'object' && settings !== null && 'disable_signup' in settings && settings.disable_signup === true;

/** Every address leads to the app, and search engines leave it alone, as on the test site. Nobody may put it in a page of theirs. */
export const siteSettings = ({ rewrites, headers }: Vercel) => ({
  framework: null,
  rewrites,
  headers: headers.map((one) => ({ ...one, headers: [...one.headers, { key: 'X-Frame-Options', value: 'DENY' }] })),
});
