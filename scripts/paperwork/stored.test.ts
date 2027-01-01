// The privacy policy has to be true for every column in the database (section 22 of docs/SPEC.md). Whoever adds one gets
// a failing test here, and docs/paperwork/what-is-stored.md says what to do.
const { readFileSync } = jest.requireActual<{ readFileSync: (file: string, as: 'utf8') => string }>('node:fs');
const read = (file: string) => readFileSync(file, 'utf8');

/** Table and column names out of the types that Supabase makes. */
function inTheDatabase(): Record<string, string[]> {
  const types = read('src/types/database.ts');
  const tables = types.slice(types.indexOf('Tables: {'), types.indexOf('Views: {'));
  const rows = [...tables.matchAll(/"?(\w+)"?: \{\s+Row: \{([^}]*)\}/g)];
  return Object.fromEntries(rows.map(([, table, columns]) => [table, [...columns.matchAll(/"?(\w+)"?: /g)].map(([, column]) => column).sort()]));
}

const written = [...read('docs/paperwork/what-is-stored.md').matchAll(/^\| `(\w+)` \| (`.+`) \| (.+) \|$/gm)].map(([, table, columns, policy]) => ({
  table,
  columns: [...columns.matchAll(/`(\w+)`/g)].map(([, column]) => column).sort(),
  policy,
}));

test('what-is-stored.md names every table and column', () => {
  const database = inTheDatabase();
  expect(Object.keys(database).length).toBeGreaterThan(20); // or nothing was read
  expect(Object.fromEntries(written.map(({ table, columns }) => [table, columns]))).toEqual(database);
});

test.each(written)('the policy still has the words about $table', ({ policy }) => {
  const quotes = [...policy.matchAll(/"([^"]+)"/g)].map(([, words]) => words);
  if (quotes.length === 0) expect(policy).toBe('Nothing about a person');
  for (const words of quotes) expect(read('docs/paperwork/privacy-policy.md')).toContain(words);
});
