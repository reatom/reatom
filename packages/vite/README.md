# @reatom/vite

Vite plugin that automatically handles Reatom [routing HMR](https://www.reatom.dev/handbook/routing/#hot-module-replacement-vite) and [`@reatom/jsx` mount HMR](https://www.reatom.dev/reference/jsx#hot-module-replacement-vite).

## Installation

```sh
npm install -D @reatom/vite
```

## Usage

```ts
import { defineConfig } from 'vite'
import { reatom } from '@reatom/vite'

export default defineConfig({
  plugins: [reatom()],
})
```

In development the plugin:

1. **Routes** — tracks `reatomRoute(...)` / `parent.reatomRoute(...)` calls. After an edit it removes the old routes from `parent.routes` / `urlAtom.routes` and retries the parent outlet (plain `routes` objects do not invalidate `outlet` on their own). If other modules import a root route from the edited module, or added children to its routes, they are updated too. Vite reloads the page if such an import reaches an entry module that does not accept updates. An edit with a syntax error keeps the current page, except in a module that calls `mount()`.
2. **JSX** — tracks `mount(...)` from `@reatom/jsx`, then on hot dispose calls `unmount()` so the re-executed module can mount a fresh tree.

Modules that already contain `import.meta.hot` are left untouched so manual HMR keeps working.

### Options

```ts
reatom({
  routes: true, // default
  jsx: true, // default
  include: [/src\//],
  exclude: [/stories\//],
})
```
