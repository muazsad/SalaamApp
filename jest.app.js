// Loads every screen of the app, for tests that go through the real routes. Import it after the testing
// library. Without it, the first test of a file would load and translate the whole app while its clock
// runs. That took most of the five seconds a test may take, and on a slow computer all of them.
const { readdirSync } = require('node:fs');
const path = require('node:path');

const routes = path.join(__dirname, 'src/app');
for (const file of readdirSync(routes, { recursive: true })) {
  if (file.endsWith('.tsx')) require(path.join(routes, file));
}
