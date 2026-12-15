# Reusing an executable scenario

Use the [shared inbox example](../SKILL.md#use-the-same-language-at-every-layer).
The examples below assume the same `archiveOne` function and fresh
`createModelInbox(subjects)` adapter used by the module test. Use the
project's existing equivalents. Choose checks according to the risk.

## Affected runs and slow tests

From the package directory, start with the narrowest relevant Vitest run.

```sh
pnpm exec vitest run src/Inbox.test.ts -t 'archiving one message'
pnpm exec vitest related src/archiveOne.ts --run
pnpm exec vitest run --changed HEAD
```

Check the collected tests. A static import graph can miss indirect fixtures,
dynamic imports and story registration. Run consumer stories explicitly
after changing shared setup. For an already committed branch use the actual
comparison ref instead of `HEAD`.

| Suspected cost        | Experiment                                                                                                                               | Preserve                                                                                      |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Network or database   | Replay with a deterministic MSW handler or seeded in-memory repository. Measure the same operation against the real boundary separately. | Keep client parsing and error handling real when those are the risk.                          |
| Animation or debounce | Use reduced motion for unrelated transitions. Advance a controlled model clock to the deadline.                                          | Keep actual frames for focus, motion, scrolling or visual regressions.                        |
| Setup                 | Time import, mount and teardown separately. Prepare immutable input once and create fresh mutable state per run.                         | Run a second case after the first to expose leaks.                                            |
| Product latency       | Time the user action to the first usable result. Repeat with fixed data and viewport.                                                    | Report cold and warm runs separately. Exclude recording delays and deliberate fixture pauses. |

## Challenge the same assertions

**Mutation.** In an isolated checkout or copy, change the archive command to
mark a message read. Run the unchanged example. `dontSeeInInbox(target)`
must fail. Remove both messages instead and `seeUnread(kept)` must fail.
Restore the original and rerun. A setup failure does not count. A surviving
mutation identifies a missing observation or an equivalent change.

**Property tests.** When fast-check is available, put this beside the module
test. Generate valid distinct subjects, seed a fresh inbox for every trial
and let the existing scenario supply all assertions.

```ts
import fc from 'fast-check'
import { test } from 'vitest'
import { archiveOne } from './archiveOne'
import { createModelInbox } from './modelInbox'

test('archiving affects only the chosen subject', async () => {
  const subject = fc.stringMatching(/^[A-Za-z0-9]{1,24}$/)
  await fc.assert(
    fc.asyncProperty(subject, subject, async (first, second) => {
      fc.pre(first !== second)
      await archiveOne(createModelInbox([first, second]), first, second)
    }),
  )
})
```

Record the failing seed and shrink path. Promote the smallest failure to a
named example.

**Fuzzing.** Give an async fuzz runner a target like this one. Seed it with
`Invoice\nInvoice2` to challenge prefix matching. Let the runner mutate the
bytes and retain failing inputs. Here subjects are distinct, nonempty lines.
Use the project's input rules when decoding the corpus.

```ts
import { archiveOne } from './archiveOne'
import { createModelInbox } from './modelInbox'

export async function fuzzArchive(bytes: Uint8Array) {
  const [first, second] = new TextDecoder().decode(bytes).split('\n')
  if (!first || !second || first === second) return
  await archiveOne(createModelInbox([first, second]), first, second)
}
```

Replay the minimized pair through the module test. Use a runner with the
adapter's assertion library available, or supply runner-independent
assertions. Test malformed data at the parser boundary with its own
rejection contract.

## Benchmark in Vitest 5

Check the installed major and [benchmark guide](https://vitest.dev/guide/benchmarking).
Use a file matched by `benchmark.include`, such as `src/archive.bench.ts`.
Vitest 5 supplies `bench` through the test context in benchmark files.
Registering a task alone does not run it.

```ts
import { expect, test } from 'vitest'
import { archiveOne } from './archiveOne'
import { createModelInbox } from './modelInbox'

test('archive journey with a fresh inbox', async ({ bench }) => {
  const run = () => archiveOne(createModelInbox(['Invoice', 'Receipt']))
  const result = await bench('archive journey', run).run()
  const budgetMs = process.env.ARCHIVE_P99_MS
  if (budgetMs !== undefined) {
    expect(result.latency.p99).toBeLessThanOrEqual(Number(budgetMs))
  }
})
```

Run `pnpm exec vitest bench --run src/archive.bench.ts --reporter=verbose`.
The verbose reporter prints the distribution for a single task. To test the
budget check itself, prefix the command with `ARCHIVE_P99_MS=0` and confirm
the latency assertion fails.

Check the project name in a multi-project workspace. Benchmark projects can have a ` (bench)`
suffix. Use a single matching project for a single environment. Ordinary
test runs skip benchmarks by default.

This measurement includes seeding, actor calls and assertions. To measure
only the command, prepare a fresh model in the benchmark's `beforeEach`
option and time just the command. Read the derived result inside the timed
operation when lazy recomputation is part of the cost. Never reuse an
already archived inbox. Use the correctness test to catch a fast no-op.

For two implementations use `await bench.compare(bench('current', runCurrent),
bench('candidate', runCandidate))` with equivalent input and scope. Inspect
sample count and variance before enforcing a threshold. Set an agreed
budget on a stable runner. A microbenchmark cannot establish service RPS.

## Exercise a service under bounded load

Keep the load profile beside the scenario consumer and opt in on a dedicated
load environment. Here `withSandboxInbox` is a project fixture that verifies
the target, seeds an isolated account, supplies an API actor and cleans up in
`finally`. The numbers illustrate the shape of a profile. Replace them with
agreed limits. Do not send traffic to a live customer service.

```ts
import { expect, test } from 'vitest'
import { archiveOne } from './archiveOne'
import { withSandboxInbox } from './loadFixture'

test.skipIf(process.env.INBOX_LOAD !== '1')('archive under load', async () => {
  const profile = { workers: 4, runsPerWorker: 5, maxJourneyMs: 200 }
  const worker = async () => {
    for (let i = 0; i < profile.runsPerWorker; i++) {
      await withSandboxInbox(['Invoice', 'Receipt'], async (I) => {
        const start = performance.now()
        await archiveOne(I)
        expect(performance.now() - start).toBeLessThan(profile.maxJourneyMs)
      })
    }
  }
  const results = await Promise.allSettled(
    Array.from({ length: profile.workers }, worker),
  )
  for (const result of results) {
    if (result.status === 'rejected') throw result.reason
  }
})
```

This bounds concurrency and repetitions. For a request-rate requirement,
configure the load runner's arrival rate and duration, cap in-flight work,
and count actual requests, errors and tail latency. One scenario can issue
many requests. Reuse the same actor steps and account isolation. Keep
service traffic outside the default correctness and benchmark runs.

## Record a story

For Vitest Browser Mode with `@vitest/browser-playwright`, merge the following
into the existing provider options. Preserve other context settings. The
snippet defines the opt-in `RECORD_DIR` switch for this project.

```ts
provider: playwright({
  contextOptions: process.env.RECORD_DIR
    ? { recordVideo: { dir: process.env.RECORD_DIR } }
    : {},
})
```

1. Pick a story with deterministic renderable data. Run it without recording
   first. Use the original `play` for both runs.
2. For very fast journeys, give the actor a recording-only delay, for example
   `createActor({ clickDelay: import.meta.env.VITE_RECORD_STORY === '1' ? 350 : 0 })`.
   This paces clicks only. If the story starts by typing, add a short opening
   pause under the same flag. Keep the flag off for timing and normal tests.
3. Run one story in a new directory. Substitute its project, file and test name.

```sh
export RECORD_DIR="$(mktemp -d)"
VITE_RECORD_STORY=1 pnpm exec vitest run --project=storybook src/Inbox.stories.ts -t 'Archiving one message'
ls -lh "$RECORD_DIR"
unset RECORD_DIR
```

4. Let the run exit. [Playwright finalizes video when the context closes](https://playwright.dev/docs/videos).
   A context can contain several tests. Confirm the selected story ran and
   the WebM shows the initial state, action and final result. Check for
   blank frames, cropped controls and unrelated screens. Hand back the
   verified file path and direct Storybook link. Keep the clip out of Git.
5. If the provider cannot record, capture the story iframe with a screen
   recorder while replaying the same Interactions steps. Say what prevented
   capture if neither path works. A screenshot or trace is a different artifact.
