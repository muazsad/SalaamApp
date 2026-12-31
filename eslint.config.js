const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', 'supabase/functions/*', '!supabase/functions/_shared'] },
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: { '@typescript-eslint/no-explicit-any': 'error' },
  },
  {
    // The app and the Edge Functions both load these files, and they resolve imports differently.
    files: ['supabase/functions/_shared/**'],
    rules: {
      'no-restricted-syntax': ['error', { selector: 'ImportDeclaration', message: 'Files in _shared import nothing.' }],
    },
  },
]);
