# Examples

Start at the repository root so pnpm uses `pnpm-lock.yaml`. Some examples set `lockfile=false` in their local `.npmrc`.

By default, pnpm links local Reatom packages when their versions satisfy the ranges in an example's `package.json`. To keep an example usable as a standalone copy, use npm ranges in its manifest and avoid `workspace:` and `catalog:` ranges.

```bash
pnpm install
cd examples/<name>
pnpm --filter "{.}^..." build # local Reatom packages
pnpm dev
```

Some examples need code that is not on npm yet, so they start only from the workspace:

- `chat`, `gallery` and `react-search` use `@reatom/admin` or `@reatom/opentelemetry`;
- `reatom-jsx-dnd` and `reatom-jsx-tree` use list helpers that the latest `@reatom/core` release does not have.

The `stackblitz` start command in some manifests leaves out TypeScript, because the online editor cannot install version 7.1.

Do not commit per-example `pnpm-lock.yaml` files.

`examples/opentelemetry/` contains reference snippets only (no `package.json`).

## Publishing with the docs

`pnpm --filter @reatom/docs build` builds the local Reatom packages and bundles the [published examples](../docs/config/published-examples.ts) under `docs/dist/examples/`. The build stops if a declared Reatom dependency resolves outside this checkout's `packages/` directory.

When adding an example or a Reatom dependency to the published set, add a scoped override such as `'winamp>@reatom/jsx': 'workspace:*'` in [pnpm-workspace.yaml](../pnpm-workspace.yaml) for each Reatom dependency that uses an npm range. Run `pnpm install` from the repository root to update the lockfile.
