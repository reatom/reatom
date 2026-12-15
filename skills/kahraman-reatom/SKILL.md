---
name: kahraman-reatom
description: Design and review Reatom v1001 executable specifications. Use with Kahraman for playable feature stories, or for deciding which cases belong in isolated model tests with or without an API. Covers context isolation, async races, lifecycle and test fidelity.
---

# Kahraman for Reatom

Use the `kahraman` skill for the shared test language and playback. Check the
`reatom` skill's testing and lifecycle sections for the installed API. For a
model-only task use the project's unit runner directly. Kahraman actors need a
DOM and a user event implementation.

## Decide what each example proves

Start with the product rule and one plausible failure. Give most user-facing
features a playable Storybook example. Put exhaustive cases at the cheapest
layer that can actually expose the failure.

| Failure                                                                        | Evidence                                                                                                                                      |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| The right command exists but the wrong button, key, focus or route triggers it | Mount the real feature with its bindings. Drive the UI and assert the visible result in Storybook.                                            |
| A combination, boundary, derived value, or cancellation rule is wrong          | Exercise public actions and read public results in a fresh model context. Use named cases with literal inputs and outputs.                    |
| The model mishandles a slow, rejected or superseded operation                  | Use a controllable service at the I/O boundary. Release responses in the order that exposes the bug. Assert intermediate and final state.     |
| Request serialization, parsing or status handling is the risk                  | Keep the real client and replace transport with a local handler. Exercise the model without a view. Identify any live integration separately. |
| A user needs to understand loading, retry, stale results or recovery           | Also show that transition in Storybook. Hold or release the boundary deterministically. Keep retry as a real user action.                     |

Share scenario data and boundary fixtures across layers where helpful. Avoid
running every model case through the browser or deriving expected values from
the same model under test. Explain any product change covered only by a model
test and identify the remaining UI risk.

## Keep the mounted app and the test in the right context

- Create one Kahraman actor per `play`. Check the preview can keep two
  mounts alive independently. A shared unmount callback can tear down the
  first canvas even with separate actors.
- Trace creation, render, subscription and teardown in the actual preview.
  Prepare starting state inside the frame that renders the feature. Set up
  fixtures before mount where required. Keep user commands and expected
  outcomes out of setup.
- Let the actor use the real controls in `play`. Assert through the rendered
  UI. A new `context.start(() => someAtom())` reads a different store and can
  return the default even when the app is broken. An isolated component that
  never mounts a dialog cannot prove that the dialog stayed closed.
- For an unavoidable technical probe, retain the mounted frame explicitly and
  use `frame.run(...)` there. Keep probes separate from product acceptance.
  Give external events their own fixture controls. Never set the target atom
  to simulate a user action.
- A fresh context isolates reactive state. Storage, history, network handlers,
  browser globals and module variables can survive it. Reset owned resources
  for replay and dispose the mount and listeners on teardown, including on
  failed or interrupted runs.

## Use one vocabulary across model, API and view

Use the shared `archiveOne` example from the `kahraman` skill. The story
supplies a browser actor. The model test imports the same example and
supplies only its three operations. Assume a synchronous inbox model with
a public list of messages and an archive command. This is `modelInbox.ts`
from the module test in `kahraman`. Each call owns one frame.

```ts
import { context } from '@reatom/core'
import { expect } from 'vitest'
import type { Inbox } from './archiveOne'
import { reatomInbox } from './inbox'

export function createModelInbox(subjects: string[]): Inbox {
  const frame = context.start()
  const inbox = frame.run(() => reatomInbox(subjects))
  const find = (subject: string) =>
    frame.run(() => inbox.messages().find((item) => item.subject === subject))

  return {
    seeUnread(subject) {
      expect(find(subject)?.unread).toBe(true)
    },
    archive(subject) {
      frame.run(() => inbox.archive(subject))
    },
    dontSeeInInbox(subject) {
      // Marking a message read also removes it from the unread list.
      expect(find(subject)).toBeUndefined()
    },
  }
}
```

For API coverage, keep the same language and replace only the external
boundary. Test wire details separately if they matter. Run extra input
combinations at model speed. Use a simple direct test for a single clear
unit rule. Introduce a shared interface only for real reuse.

## Preserve isolation across steps

An ordinary async scenario can resume outside its original Reatom frame
after any `await`, including an awaited synchronous method. A wrapper around
the final promise cannot restore context inside that function. For a neutral
scenario, capture `const frame = context.start()` per test and re-enter
`frame.run(...)` in each model method and cleanup. Keep the shared steps
free of Reatom imports.

- For an inline model test, return or await `context.start(...)` per case.
  Respect an existing strict `clearStack()` setup. For an implicit global
  context use the project's `context.reset()` convention between tests.
  Avoid resetting a running story.
- Use `await wrap(promise)` across async boundaries before further Reatom
  access, and `wrap(fn)` for callbacks that leave the frame. Activate lazy
  work with the same subscription or loader the feature needs. Dispose
  subscriptions, effects and owned requests in `finally` or test teardown.
- For a stale-result rule, start A, start B, complete B, observe B, then
  settle A and observe B again. Ensure the fixture actually delivers the
  late result or observes cancellation, according to the contract. Avoid
  sleeps and assumptions about queue turns.

## Review from the test diff

Read the story as a product manager, then check isolation and causality as a
maintainer. Trace each expected result to a real observation in the same
mounted app or model context. Challenge a default-valued assertion by forcing
the opposite state in an isolated run. Check replay after another scenario,
especially with persisted preferences. If two layers share an example,
challenge a business rule and a UI binding separately. The model should
catch the first and the mounted app should catch both. Report the story
path, the failing step or uncovered rule, and which layer should catch it.
Use `reatom-review` for a broader implementation review when requested.
