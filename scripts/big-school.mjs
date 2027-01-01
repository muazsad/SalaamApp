// Loads a made-up school of a real size into the local database, for measuring how fast the app is:
// one class of 60, five of 20, and a whole school year. supabase/speed/big-school.sql says what is in it.
//
//   node scripts/big-school.mjs       `npx supabase db reset` takes it away again
//
// It never reaches the test site or the school's own database: it speaks to the database inside the local Docker
// container, and knows no other way.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

export function loadBigSchool() {
  const sizes = JSON.parse(read('src/features/quran/surahs.json')).map(({ letters }, n) => `(${n + 1}, ${letters.length})`);
  const sql = `create temporary table surah_sizes as select * from (values ${sizes.join(', ')}) as known (surah, size);\n${read('supabase/speed/big-school.sql')}`;
  execFileSync('docker', ['exec', '-i', 'supabase_db_controlpad', 'psql', '-U', 'postgres', '-qAt', '-v', 'ON_ERROR_STOP=1'], { input: sql, stdio: ['pipe', 'inherit', 'inherit'] });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) loadBigSchool();
