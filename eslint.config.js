import reatomPlugin from './packages/eslint-plugin/src/index.ts'
import {
  globals,
  js,
  simpleImportSort,
  tseslint,
  unusedImports,
} from './tools/eslint/index.js'

export default tseslint.config(
  { ignores: ['**/dist/**', '**/build/**', '**/.cache/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    plugins: {
      '@reatom': reatomPlugin,
    },
    rules: {
      ...reatomPlugin.configs.recommended.rules,
      // Off: this repository uses names that the rule rejects, for example
      // `${name}._state`, and its autofix renames atoms, which is not safe.
      '@reatom/naming-rule': 'off',
    },
  },
  {
    plugins: {
      'unused-imports': unusedImports,
    },
    rules: {
      'unused-imports/no-unused-imports': 'error',
      'unused-imports/no-unused-vars': [
        'warn',
        {
          vars: 'all',
          varsIgnorePattern: '^_',
          args: 'after-used',
          argsIgnorePattern: '^_',
        },
      ],
      '@typescript-eslint/no-unused-vars': 'off', // Disabled in favor of unused-imports/no-unused-vars
      '@typescript-eslint/no-explicit-any': 'off', // Life is hard
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-expressions': 'warn',
      'prefer-const': 'off',
      'no-var': 'off',
      'prefer-rest-params': 'off',
      'prefer-spread': 'off',
      'no-async-promise-executor': 'off',
      // TODO the rules below should be restored and relative errors should be fixed
      '@typescript-eslint/ban-ts-comment': 'off',
      '@typescript-eslint/no-empty-object-type': 'off',
      '@typescript-eslint/no-non-null-asserted-optional-chain': 'off',
    },
  },
  {
    plugins: {
      'simple-import-sort': simpleImportSort,
    },
    rules: {
      'simple-import-sort/imports': 'error',
      'simple-import-sort/exports': 'error',
    },
  },
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
        ...globals.es2021,
      },
    },
  },
  {
    // Some scripts list their globals in a `/* global */` comment
    rules: { 'no-redeclare': ['error', { builtinGlobals: false }] },
    files: ['**/*.js', '**/*.mjs', '**/*.cjs'],
  },
  {
    languageOptions: {
      parserOptions: {
        // Take the type information from the nearest tsconfig.json of each file
        projectService: {
          // TypeScript skips it: signal.test.ts has the same base name
          allowDefaultProject: ['packages/preact/src/signal.test.tsx'],
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    // These rules need type information
    rules: {
      '@typescript-eslint/await-thenable': 'error',
      '@typescript-eslint/no-array-delete': 'error',
      '@typescript-eslint/no-for-in-array': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
    },
    files: ['**/*.ts', '**/*.tsx'],
  },
)
