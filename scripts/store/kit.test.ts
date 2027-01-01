// The drafts in docs/store: each text fits its field, the forms name everything that is stored about a person, and no
// password can get into a file that everyone can read. What they are for is in section 25 of docs/SPEC.md.
type Files = { readFileSync: (file: string, as: 'utf8') => string; readdirSync: (folder: string) => string[] };
const { readFileSync, readdirSync } = jest.requireActual<Files>('node:fs');
const read = (file: string) => readFileSync(file, 'utf8');

/** The boxes to copy from: ```text apple-name 30 */
const boxes = ['listing', 'reviewers'].flatMap((file) =>
  [...read(`docs/store/${file}.md`).matchAll(/^```text (\S+) (\d+)\n([\s\S]*?)\n```$/gm)].map(([, name, limit, text]) => ({ name, limit: Number(limit), text })),
);
const box = (name: string) => boxes.find((one) => one.name === name)?.text ?? '';

/** The stores count letters, but Apple counts bytes for these two (read on January 1, 2027). */
const bytes = (text: string) => encodeURIComponent(text).replace(/%../g, '_').length;
const IN_BYTES = ['apple-keywords', 'apple-notes'];
/** Room for what the school fills in, which is longer or shorter than the gap. */
const ROOM_FOR_A_GAP = 60;

test('every text that the stores ask for is there, with its limit', () => {
  expect(Object.fromEntries(boxes.map(({ name, limit }) => [name, limit]))).toEqual({
    'apple-name': 30,
    'apple-subtitle': 30,
    'apple-promotional': 170,
    'apple-description': 4000,
    'apple-keywords': 100,
    'google-name': 30,
    'google-short': 80,
    'google-full': 4000,
    'apple-notes': 4000,
    'google-access': 1000, // ours: we could not see Google's
  });
});

test.each(boxes)('$name is not longer than $limit', ({ name, limit, text }) => {
  const gaps = text.match(/\[[^\]]+\]/g)?.length ?? 0;
  const length = IN_BYTES.includes(name) ? bytes(text) : [...text].length;
  expect(length + gaps * ROOM_FOR_A_GAP).toBeLessThanOrEqual(limit);
});

test('the keywords are what Apple takes', () => {
  const words = box('apple-keywords').split(',');
  expect(new Set(words).size).toBe(words.length);
  for (const word of words) {
    expect(word).toMatch(/^\S{3,}$/); // longer than two letters
    expect(box('apple-name').toLowerCase()).not.toContain(word);
  }
});

test.each(boxes)('$name promises nothing that is not there, and names nothing that the stores refuse', ({ name, text }) => {
  expect(text).not.toMatch(/\b(texting|texts|text messages?|sms|whatsapp|tuition|payments?)\b/i); // switched off, or not built
  expect(text).not.toMatch(/for (kids|children)\b/i); // only for Apple's Kids category
  expect(text).not.toMatch(/\b(best|free|#1|new!)/i);
  if (name.startsWith('apple')) expect(text).not.toMatch(/android|google/i);
  else expect(text).not.toMatch(/apple|iphone|app store/i);
});

test('the answers for the privacy forms name every table that holds something about a person', () => {
  const tables = [...read('docs/paperwork/what-is-stored.md').matchAll(/^\| `(\w+)` \| `.+` \| (.+) \|$/gm)];
  const personal = tables.filter(([, , policy]) => policy !== 'Nothing about a person').map(([, table]) => table);
  expect(personal.length).toBeGreaterThan(15); // or nothing was read
  const forms = read('docs/store/privacy-forms.md');
  expect(personal.filter((table) => !forms.includes(`\`${table}\``))).toEqual([]);
});

test('no password, and no email that could be real', () => {
  for (const file of readdirSync('docs/store')) {
    const text = read(`docs/store/${file}`);
    expect(text).not.toMatch(/password\s*[:=]\s*[^\s\[]/i);
    for (const [email] of text.matchAll(/[\w.+-]+@[\w.-]+\.\w+/g)) expect(email).toMatch(/example\.com$/);
  }
});
