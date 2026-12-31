// typescript-eslint needs the TypeScript 6 API, but the workspace root is on
// TypeScript 7. This package has its own `typescript`, so everything that
// `eslint.config.js` imports from here resolves TypeScript 6, and only that.
// When typescript-eslint accepts TypeScript 7, move the dependencies back to
// the root and delete this package.
export { default as js } from '@eslint/js'
export { default as simpleImportSort } from 'eslint-plugin-simple-import-sort'
export { default as unusedImports } from 'eslint-plugin-unused-imports'
export { default as globals } from 'globals'
export { default as tseslint } from 'typescript-eslint'
