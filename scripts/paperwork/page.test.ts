import { CSS, gapsIn, PAGES, toPage } from './page';

const { readFileSync } = jest.requireActual<{ readFileSync: (file: string, as: 'utf8') => string }>('node:fs');
const document = (name: string) => readFileSync(`docs/paperwork/${name}.md`, 'utf8');
const names = Object.keys(PAGES) as (keyof typeof PAGES)[];
const DRAFT = '> **Draft, not published.** Not yet.';
const page = (text: string) => toPage('privacy-policy', `# Title\n\n${DRAFT}\n\n${text}`);
const main = (text: string) => /<main>\n([\s\S]*)\n<\/main>/.exec(page(text))?.[1];

describe.each(names)('%s', (name) => {
  const html = toPage(name, document(name));

  test('says on top that it is a draft, and asks search engines to leave it alone', () => {
    expect(html).toMatch(/<body>\n<p class="draft"><strong>Draft, not published\.<\/strong>/);
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
  });
  test('has every word of its document, and none of the notes for the school', () => {
    const words = (text: string) => text.split(/[\s"]+/).filter((word) => /\w/.test(word));
    const shown = html
      .replace(/^[\s\S]*<body>|<header>[\s\S]*<\/header>|<footer>[\s\S]*$/g, '')
      .replace(/<br>|<\/?(p|li|ul|ol|h\d)[^>]*>/g, ' ')
      .replace(/<[^>]+>/g, '')
      .replace(/&quot;/g, '"');
    const written = document(name)
      .replace(/<!--[\s\S]*?-->\s+# .+/g, '') // the title, which stands under the draft mark on the page
      .replace(/\]\([a-z-]+\.md\)/g, '')
      .replace(/^(#+|>|-|\d+\.) /gm, '')
      .replace(/\*\*/g, '');
    const plain = (text: string) => words(text).map((word) => word.replace(/[[\]]/g, ''));
    expect(plain(shown)).toEqual(plain(written));
    expect(html).toContain(`<h1>${/^# (.+)$/m.exec(document(name))?.[1]}</h1>`);
    expect(html).not.toMatch(/Not legal advice|help\.twilio\.com/);
  });
  test('shows every gap', () => {
    expect(gapsIn(document(name)).length).toBeGreaterThan(0);
    for (const gap of gapsIn(document(name))) expect(html).toContain(`<mark>${gap}</mark>`);
  });
  // The repository is public. Such a detail belongs in the school's own copy, when it is published.
  test('holds no email address, phone number or address of a website', () => {
    expect(html.replace(/href="[a-z-]+\.(html|css)"/g, '')).not.toMatch(/@|https?:|www\.|\d{3}[-. ]\d{4}/);
  });
  test('loads nothing from anywhere else, and runs nothing', () => {
    expect(html).not.toMatch(/<script|<iframe|<img|<form|\son\w+=|src=/);
    expect(CSS).not.toMatch(/@import|https?:/);
  });
});

test('a page cannot be made without the draft mark, or without a title', () => {
  expect(() => toPage('privacy-policy', '# Title\n\nText')).toThrow('Draft, not published.');
  expect(() => toPage('privacy-policy', `${DRAFT}\n\nText`)).toThrow('title');
});

test('makes headings, lists, steps and lines', () => {
  expect(main('## One\n\n### Two')).toBe('<h2>One</h2>\n<h3>Two</h3>');
  expect(main('- a **b**\n- c')).toBe('<ul>\n<li>a <strong>b</strong></li>\n<li>c</li>\n</ul>');
  expect(main('1. a\n2. b')).toBe('<ol>\n<li><span>a</span></li>\n<li><span>b</span></li>\n</ol>');
  expect(main('a\nb "c" & d')).toBe('<p>a<br>\nb &quot;c&quot; &amp; d</p>');
  expect(main('[terms](texting-terms.md)')).toBe('<p><a href="texting-terms.html">terms</a></p>');
});

test.each(['[site](https://example.com)', '[file](README.md)', '| a | b |', '<b>a</b>', '**a', '`a`', '- a\nb', '2. a', '#### a', '[x](other.md)'])(
  'stops at what it does not know: %s',
  (text) => expect(() => page(text)).toThrow(),
);
