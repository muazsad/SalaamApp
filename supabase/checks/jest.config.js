// Runs the app's own code against the running local stack: `npm run parent:test`, `npm run staff:test`
// and `npm run people:test`. These files end in .live.ts, so that `npm test`, which needs no database,
// leaves them out.
const { execFileSync } = require('node:child_process');

const status = JSON.parse(execFileSync('npx', ['supabase', 'status', '--output', 'json'], { encoding: 'utf8' }));
process.env.EXPO_PUBLIC_SUPABASE_URL = status.API_URL;
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = status.PUBLISHABLE_KEY;
process.env.LOCAL_SECRET_KEY = status.SECRET_KEY;

module.exports = {
  preset: 'jest-expo',
  rootDir: '../..',
  globalSetup: './supabase/checks/global-setup.js',
  testEnvironment: './supabase/checks/jest-environment.js',
  setupFiles: ['./jest.setup.js'],
  testMatch: ['<rootDir>/supabase/checks/*.live.ts'],
};
