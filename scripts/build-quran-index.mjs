// Run once. Makes the two small files the app needs from the quran-json package.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';

const quran = createRequire(import.meta.url)('quran-json/dist/quran.json');
const countLetters = (text) => text.match(/\p{Lo}/gu)?.length ?? 0;

const surahs = quran.map((s) => ({
  name: s.transliteration,
  letters: s.verses.map((v) => countLetters(v.text)),
}));

const ayahs = surahs.flatMap((s) => s.letters);
if (surahs.length !== 114 || ayahs.length !== 6236 || ayahs.includes(0)) {
  throw new Error('The Quran data is not what we expect. Stop and check the source.');
}

mkdirSync('src/features/quran', { recursive: true });
writeFileSync('src/features/quran/surahs.json', JSON.stringify(surahs) + '\n');

mkdirSync('supabase/functions/_shared', { recursive: true });
writeFileSync(
  'supabase/functions/_shared/surah-names.ts',
  `// Made by scripts/build-quran-index.mjs. Do not edit.\nexport const SURAH_NAMES = ${JSON.stringify(surahs.map((s) => s.name), null, 2)};\n`,
);

console.log(`114 surahs, 6236 ayahs, ${ayahs.reduce((a, b) => a + b)} letters`);
