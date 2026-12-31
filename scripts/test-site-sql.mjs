// Prints supabase/test-site/setup.sql with everything filled in, ready to run on the test database.
// supabase/test-site/README.md says when. It holds no secret.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { LOGINS, PASSWORD } from '../src/features/test-site/logins.ts';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const quoted = (text) => `'${text.replaceAll("'", "''")}'`;

/** `seal` shows which database this is for. The checks pass one that was made on the local database. */
export function setupSql({ seal } = JSON.parse(read('supabase/test-site/project.json'))) {
  const seed = read('supabase/seed.sql');
  // The ids of the shared logins are in the made-up school, next to their emails.
  const ids = LOGINS.map(({ email }) => {
    const n = /^parent(\d\d)@/.exec(email)?.[1];
    const id = n ? `00000000-0000-4000-8000-0000000001${n}` : new RegExp(`'([0-9a-f-]{36})',[^\\n]*'${email}'`).exec(seed)?.[1];
    if (!id) throw new Error(`${email} is not in the made-up school.`);
    return `(${quoted(id)}::uuid)`;
  });
  const values = {
    seal_id: quoted(seal.id),
    seal_nonce: quoted(seal.nonce),
    seal_secret: quoted(seal.secret),
    shared_ids: ids.join(', '),
    seed: quoted(seed),
    password: quoted(PASSWORD),
  };
  // A function, because "$" in the seed would mean something in a plain replacement.
  return read('supabase/test-site/setup.sql').replace(/\{\{(\w+)\}\}/g, (_, name) => values[name]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(setupSql());
