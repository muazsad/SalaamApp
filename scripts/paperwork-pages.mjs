// Makes the drafts of the web pages out of docs/paperwork: `npm run pages`. They go to docs/paperwork/pages, which git
// ignores and which is in no build of the app. Open one in a browser to read it. Nothing is published. See section 22 of
// docs/SPEC.md.
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { CSS, gapsIn, PAGES, toPage } from './paperwork/page.ts';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const OUT = path.join(root, 'docs/paperwork/pages');
const FONTS = ['markazi-text/700Bold/MarkaziText_700Bold', 'readex-pro/400Regular/ReadexPro_400Regular', 'readex-pro/600SemiBold/ReadexPro_600SemiBold'];

export function makePages() {
  const documents = Object.keys(PAGES).map((name) => [name, readFileSync(path.join(root, 'docs/paperwork', `${name}.md`), 'utf8')]);
  const pages = documents.map(([name, text]) => [name, toPage(name, text)]); // all of them, or none
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(path.join(OUT, 'fonts'), { recursive: true });
  for (const [name, html] of pages) writeFileSync(path.join(OUT, `${name}.html`), html);
  writeFileSync(path.join(OUT, 'pages.css'), CSS);
  for (const font of FONTS) copyFileSync(path.join(root, 'node_modules/@expo-google-fonts', `${font}.ttf`), path.join(OUT, 'fonts', `${path.basename(font)}.ttf`));
  return documents.map(([name, text]) => ({ name, gaps: gapsIn(text) }));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const { name, gaps } of makePages()) console.log([`${path.join('docs/paperwork/pages', name)}.html`, ...gaps.map((gap) => `  ${gap}`)].join('\n'));
}
