# Exposing Reatom actions and snapshots through WebMCP

## Give software the same controls as a person

Treat WebMCP as another way to use the application. Start with a task a person
can perform in the UI. Put its validation, permission checks and state changes
in one action. Call that action from the UI and expose it with `withMcp`.
A read-only computed can present the same result to both callers.

For example, a **Save draft** button and a WebMCP tool can call the same
`saveDraft({ title, body })` action. Both should reject invalid input, save the
same document and update the same status. If the button alone marks the draft
as saved, a tool call leaves the UI stale. Keep that update in the action.
Expose only the data and operations the caller is allowed to use. Internal
setters, intermediate writes and raw UI events can stay private.

## Loading a game position

The action takes one object. Register it once in the Reatom context that owns
the game. This example replaces the whole position, so omitting `firstSpawn`
clears any previous override.

```ts
import { action, atom, withMcp } from '@reatom/core'

interface Position {
  grid: number[][]
  score: number
  seed: number
  firstSpawn?: 2 | 4
}

const position = atom<Position | null>(null, 'position')
const four = { type: 'array', minItems: 4, maxItems: 4 }
const inputSchema = {
  type: 'object',
  properties: {
    grid: {
      ...four,
      items: { ...four, items: { type: 'integer', minimum: 0 } },
    },
    score: { type: 'integer' },
    seed: { type: 'integer', minimum: 0, maximum: 0xffffffff },
    firstSpawn: { enum: [2, 4] },
  },
  required: ['grid', 'score', 'seed'],
  additionalProperties: false,
}

const startChallenge = action(({ grid, score, seed, firstSpawn }: Position) => {
  if (
    !Array.isArray(grid) ||
    grid.length !== 4 ||
    !grid.every(
      (row) =>
        Array.isArray(row) &&
        row.length === 4 &&
        row.every((cell) => Number.isInteger(cell) && cell >= 0),
    ) ||
    !Number.isInteger(score) ||
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > 0xffffffff ||
    (firstSpawn !== undefined && firstSpawn !== 2 && firstSpawn !== 4)
  ) {
    throw new Error('Invalid position')
  }
  position.set({ grid, score, seed, firstSpawn })
  return { loaded: true }
}, 'startChallenge').extend(
  withMcp({ description: 'Load a game position.', inputSchema }),
)

const unregister = await startChallenge.registerMcp()
// Call unregister() when the game unmounts.
```

A host that captures the descriptor in `registerTool(tool, { signal })` can
invoke `await tool.execute({ grid, score: 0, seed: 42, firstSpawn: 2 })`.
The native discovery API returns a different object. In a WebMCP-enabled
browser, use the tool returned by `getTools()` with the same model context.

```js
const context = document.modelContext
const tool = (await context.getTools()).find((t) => t.name === 'startChallenge')
const grid = [
  [2, 2, 0, 0],
  [0, 0, 0, 0],
  [0, 0, 0, 0],
  [0, 0, 0, 0],
]
await context.executeTool(tool, { grid, score: 0, seed: 42 })
```

## Ownership and errors

- Extending a target has no registration side effects. Reading an extended
  atom through a tool returns its current value. It never writes to the atom.
- `registerMcp()` resolves to an idempotent cleanup function. Inside an async
  Reatom action, use `await wrap(startChallenge.registerMcp())` if you need
  to access the context afterwards. A parent abort also releases the tool.
- A failed registration rejects without removing another tool with the same
  name. On SSR or without a registry, registration resolves to a no-op.
- The extension forwards JSON Schema metadata. Validate inputs and enforce
  permissions in application code. Return JSON-serializable results.
- Each execution gets its own abort scope. Browser cancellation and teardown
  cancel pending `await wrap(...)` work. Pass `abortVar.require().signal` to
  cancellable I/O. Cancellation cannot undo committed writes.

## Design and verification, 2026-12-18

Core had no existing WebMCP registration sites. The [reusable withMCP](https://reatom.github.io/reusables/withMCP/)
provided the action pattern. Registering on import would capture a context
before mount. Registering on first atom read would leave the browser holding
the callback after the view closed. Explicit registration for both kinds of
target lets the caller choose the owner and observe asynchronous failures.
The host owns tool names and duplicate detection. Reatom supplies `wrap` for
callbacks and `abortVar.subscribe()` for the registration lifetime.

Detection stops at the first available `registerTool` method.

| Registry                                                                                     | Descriptor                                                         | Verification                                                                               |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| [Draft window.toolManager](https://webmachinelearning.github.io/webmcp/)                     | Metadata under `naturalLanguageProperties`, including both schemas | Mock registry in `withMcp.test.ts`                                                         |
| [Chromium document.modelContext](https://developer.chrome.com/docs/ai/webmcp/imperative-api) | Top-level metadata, registration signal                            | Chromium 160.0.8195.19 with WebMCP enabled, registration, discovery, execution and cleanup |
| [Legacy navigator.modelContext](https://developer.chrome.com/docs/ai/webmcp/updates)         | Top-level metadata, optional `unregisterTool(name)`                | Mock registry in `withMcp.test.ts`                                                         |

The Node tests also exercise isolation, delayed registration, rejection,
cancellation and SSR. A discovery-only model context is skipped.
