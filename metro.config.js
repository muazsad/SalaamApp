// The same as Expo's own settings, with one addition: the test site. `npm run test-site:build` sets
// TEST_SITE, and only then, only for the web, src/features/test-site/on.tsx takes the place of the empty
// index.ts next to it. Every other build does not contain those files at all, so nothing in it can be
// switched on by a setting, a mistake or a stranger. scripts/check-real-build.mjs proves it.
const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');

const { url: testDatabase } = require('./supabase/test-site/project.json');

const config = getDefaultConfig(__dirname);
const isTestSite = process.env.TEST_SITE === 'on';

/** The hosted test database, or the local one, which holds the same made-up school. */
const isMadeUp = (url) => url === testDatabase || url === 'http://127.0.0.1:54321';

if (isTestSite && !isMadeUp(process.env.EXPO_PUBLIC_SUPABASE_URL)) {
  throw new Error('The test site has logins that everyone may use, so it can only be built for the test database.');
}

if (isTestSite) {
  config.resolver.resolveRequest = (context, moduleName, platform) =>
    moduleName === '@/features/test-site' && platform === 'web'
      ? { type: 'sourceFile', filePath: path.join(__dirname, 'src/features/test-site/on.tsx') }
      : context.resolveRequest(context, moduleName, platform);
}

module.exports = config;
