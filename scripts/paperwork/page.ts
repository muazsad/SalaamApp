// Turns a document of docs/paperwork into a web page that looks like the app (sections 6 and 22 of docs/SPEC.md).
// It knows only the few things those documents use, and stops at anything else, so that nothing is lost on the way.
import { colors } from '../../src/theme.ts';

/** The documents that become pages, in the order of the links at the end of each. */
export const PAGES = {
  'privacy-policy': 'Privacy policy',
  'texting-terms': 'Texting terms',
  'delete-account': 'Delete your account',
} as const;
type Name = keyof typeof PAGES;

const GAP = /\[(SCHOOL TO FILL IN|SCHOOL TO CONFIRM|NOT SWITCHED ON YET): ([^\]]+)\]/g;

/** What still has to be filled in, agreed to or built, in the words of the document. Each is there once. */
export const gapsIn = (document: string): string[] => [...new Set(withoutNotes(document).match(GAP) ?? [])];

export function toPage(name: Name, document: string): string {
  const blocks = withoutNotes(document).trim().split(/\n{2,}/);
  const title = /^# (.+)$/.exec(blocks[0])?.[1];
  const draft = /^> (\*\*Draft, not published\.\*\*.+)$/.exec(blocks[1] ?? '')?.[1];
  if (!title) throw new Error(`${name}: the first line has to be the title.`);
  // There is no way to make a page without this. Publishing is a decision of its own (section 22 of the spec).
  if (!draft) throw new Error(`${name}: the line "Draft, not published." has to stand under the title.`);

  const links = (Object.keys(PAGES) as Name[]).filter((other) => other !== name).map((other) => `<a href="${other}.html">${PAGES[other]}</a>`);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${escaped(title)} (draft): ControlPad, Salaam Institute</title>
<link rel="stylesheet" href="pages.css">
</head>
<body>
<p class="draft">${inline(draft)}</p>
<header>
${BEADS}
<h1>${escaped(title)}</h1>
</header>
<main>
${blocks.slice(2).map(block).join('\n')}
</main>
<footer>${links.join(' ')}</footer>
</body>
</html>
`;
}

/** Notes for the school stand between <!-- and -->. They are not for the web. */
const withoutNotes = (document: string): string => document.replace(/<!--[\s\S]*?-->/g, '');

const escaped = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function inline(text: string): string {
  const html = escaped(text)
    .replace(GAP, '<mark>[$1: $2]</mark>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([a-z-]+)\.md\)/g, (_, words: string, other: string) => {
      if (!Object.hasOwn(PAGES, other)) throw new Error(`There is no page for ${other}.md.`);
      return `<a href="${other}.html">${words}</a>`;
    });
  const left = /\*\*|\]\(|`|&lt;/.exec(html.replace(/<mark>.*?<\/mark>/g, ''));
  if (left) throw new Error(`This cannot be put on a page: ${text}`);
  return html;
}

function block(text: string): string {
  const lines = text.split('\n');
  const heading = /^(##|###) (.+)$/.exec(text);
  if (heading) return heading[1] === '##' ? `<h2>${inline(heading[2])}</h2>` : `<h3>${inline(heading[2])}</h3>`;
  if (lines.every((line) => line.startsWith('- '))) return `<ul>\n${lines.map((line) => `<li>${inline(line.slice(2))}</li>`).join('\n')}\n</ul>`;
  // The number is drawn in a bead, so a screen reader gets it from the list itself.
  if (lines.every((line, n) => line.startsWith(`${n + 1}. `))) {
    return `<ol>\n${lines.map((line) => `<li><span>${inline(line.replace(/^\d+\. /, ''))}</span></li>`).join('\n')}\n</ol>`;
  }
  if (lines.some((line) => /^(#|>|\||\d+\.|[-*+] |\s)/.test(line))) throw new Error(`This cannot be put on a page: ${text}`);
  return `<p>${lines.map(inline).join('<br>\n')}</p>`;
}

/** The string of beads from the app's icon, lying down: two are done, and the next one is open. */
const BEADS = `<svg class="beads" viewBox="0 0 96 24" aria-hidden="true"><path d="M0 12H74"/><circle class="done" cx="18" cy="12" r="8"/><circle class="done" cx="48" cy="12" r="8"/><circle cx="82" cy="12" r="8"/></svg>`;

/**
 * Sizes are in rem, so that they follow the browser's text size. 1rem is 16, the app's body text. As in the app, headings
 * grow by as many points as the text does, not by as many times: otherwise large text breaks their words.
 */
export const CSS = `@font-face { font-family: "Markazi Text"; font-weight: 700; src: url("fonts/MarkaziText_700Bold.ttf"); font-display: swap; }
@font-face { font-family: "Readex Pro"; font-weight: 400; src: url("fonts/ReadexPro_400Regular.ttf"); font-display: swap; }
@font-face { font-family: "Readex Pro"; font-weight: 600; src: url("fonts/ReadexPro_600SemiBold.ttf"); font-display: swap; }
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
body { margin: 0; background: ${colors.paper}; color: ${colors.ink}; font: 400 1rem/1.6 "Readex Pro", system-ui, sans-serif; overflow-wrap: break-word; }
.draft { margin: 0; padding: 0.75rem 1.25rem; background: ${colors.thread}; color: ${colors.paper}; text-align: center; text-wrap: balance; }
header, main, footer { max-width: 40rem; margin: 0 auto; padding: 0 1.25rem; }
header { padding-top: 2rem; text-align: center; }
.beads { width: 6rem; fill: none; stroke: ${colors.thread}; stroke-width: 2; }
.beads .done { fill: ${colors.thread}; }
h1, h2 { font-family: "Markazi Text", serif; font-weight: 700; color: ${colors.thread}; text-align: center; text-wrap: balance; }
h1 { margin: 0.5rem 0 1.25rem; font-size: calc(1rem + 26px); line-height: 1.1; }
h2 { margin: 2.5rem 0 0.75rem; font-size: calc(1rem + 12px); line-height: 1.15; }
h3 { margin: 1.5rem 0 0.5rem; font-size: 1.0625rem; line-height: 1.4; }
p { margin: 0.75rem 0; }
strong { font-weight: 600; }
a { color: ${colors.thread}; text-underline-offset: 0.2em; }
ul, ol { margin: 0.75rem 0; padding: 0; list-style: none; }
ul > li { position: relative; margin: 0.5rem 0; padding-left: 1.25rem; }
ul > li::before { content: ""; position: absolute; left: 0.125rem; top: 0.6em; width: 0.4rem; height: 0.4rem; border-radius: 50%; background: ${colors.thread}; }
ol { counter-reset: step; }
ol > li { position: relative; display: flex; gap: 0.875rem; padding-bottom: 1rem; counter-increment: step; }
ol > li::before { content: counter(step); flex: none; z-index: 1; width: 2rem; height: 2rem; border: 2px solid ${colors.thread}; border-radius: 50%; background: ${colors.paper}; color: ${colors.thread}; font-weight: 600; line-height: 1.75rem; text-align: center; }
ol > li::after { content: ""; position: absolute; left: calc(1rem - 1px); top: 0; bottom: 0; width: 2px; background: ${colors.thread}; }
ol > li:last-child { padding-bottom: 0; }
ol > li:last-child::after { display: none; }
ol > li > span { min-width: 0; padding-top: 0.2rem; }
mark { padding: 0.1em 0.3em; border-radius: 0.3em; background: ${colors.wash}; color: ${colors.ink}; box-decoration-break: clone; -webkit-box-decoration-break: clone; }
footer { display: flex; flex-wrap: wrap; justify-content: center; gap: 0 1.5rem; margin-top: 2.5rem; padding-bottom: 2.5rem; }
footer a { display: flex; align-items: center; min-height: 3rem; }
`;
