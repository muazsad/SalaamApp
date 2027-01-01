// The printed pages and the set-up guide name buttons and headings of the app. This keeps them true when the app changes.
const { readdirSync, readFileSync } = jest.requireActual<{
  readdirSync: (folder: string, options: { recursive: true }) => string[];
  readFileSync: (file: string, as: 'utf8') => string;
}>('node:fs');

const PAGES = ['teachers', 'parents', 'daily-sheet', 'back-to-paper'];
const page = (name: string) => readFileSync(`docs/pilot/pages/${name}.html`, 'utf8');
const plain = (text: string) => text.replace(/&#39;|’/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');

const app = ['src', 'supabase/functions/_shared']
  .flatMap((folder) => readdirSync(folder, { recursive: true }).map((file) => `${folder}/${file}`))
  .filter((file) => /\.tsx?$/.test(file) && !/\.test\.|made-up|test-site|types\/database/.test(file))
  .map((file) => plain(readFileSync(file, 'utf8').replace(/\$\{.*?\}/g, '…')))
  .join('\n');
/** In the app as a text of its own: between quotes or tags, or at the start of one that goes on with a name or a number. */
const isInApp = (words: string) => ["'", '"', '`', '>', '> '].some((before) => ["'", '"', '`', '<', ' <', ' …', '. ', ' …`'].some((after) => app.includes(before + words + after)));

describe.each(PAGES)('%s', (name) => {
  const words = [...page(name).matchAll(/<b>(.*?)<\/b>/g)].map(([, text]) => plain(text).replace(/:$/, ''));
  test('names only what is in the app', () => {
    expect(words.length).toBeGreaterThan(0);
    expect(words.filter((one) => !isInApp(one))).toEqual([]);
  });
  // The repository is public, and the school's details are not ours to guess.
  test('has gaps for the details of the school, and none filled in', () => {
    expect(page(name)).toContain('class="gap"');
    expect(page(name)).not.toMatch(/@[a-z]+\.[a-z]+|https?:|\d{3}[-. ]\d{4}|Salaam/);
  });
  test('loads nothing from anywhere else', () => expect(page(name)).not.toMatch(/<script|src=|url\(/));
});

test('the set-up guide names only what is in the app, where it is about the app', () => {
  const guide = plain(readFileSync('docs/pilot/setup.md', 'utf8'));
  const parts = ['## 8. ', '## 10. ', '## Shut out one person', '### 7. '].map((title) => guide.slice(guide.indexOf(title)).split(/ ###? | --- /)[0]);
  const words = parts.flatMap((part) => [...part.matchAll(/\*\*(.+?)\*\*/g)].flatMap(([, text]) => text.split(', ')));
  const notInApp = ['2', 'Undo:', 'Check:', 'If no code comes:', 'Texting numbers:', 'Tried.', 'What it costs:', 'Nobody else has an agreement yet,', 'Not for a lost phone: "Works at the school now".'];
  expect(words.length).toBeGreaterThan(20);
  expect(words.filter((one) => !notInApp.includes(one) && !isInApp(one))).toEqual([]);
});

test('every file that the guides link to or run is there', () => {
  const files = ['README', 'setup', 'what-is-missing'].map((name) => readFileSync(`docs/pilot/${name}.md`, 'utf8')).join('\n');
  const named = [...files.matchAll(/(?:scripts|supabase\/real)\/[\w./-]*\w|supabase\/real/g)].map(([file]) => file);
  const linked = [...files.matchAll(/\]\((?!https?:|#)([^)#]+)/g)].map(([, file]) => `docs/pilot/${file}`);
  expect(named.length + linked.length).toBeGreaterThan(5);
  for (const file of [...named, ...linked]) expect({ file, there: exists(file) }).toEqual({ file, there: true });
});

const { existsSync: exists } = jest.requireActual<{ existsSync: (file: string) => boolean }>('node:fs');
