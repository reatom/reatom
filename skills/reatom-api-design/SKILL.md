---
name: reatom-api-design
description: Design new Reatom primitives, extensions and public APIs or simplify existing helpers. Use for API exploration, composition and ownership decisions, async counterexamples, design logs and migration of approved designs. Start from ideal application code and test the smallest contract that supports it.
---

# Reatom API design

Optimize the code people write repeatedly. Extra library complexity can be worth paying once when it removes repeated work, enforces an important invariant and can be tested centrally. Name the cost to users who never opt in. Keep domain decisions visible to the application.

Choose the mode that matches the request. Use only the steps that can change the decision.

- **Discovery** for a new capability or an unsettled contract. Write the ideal usage, question the problem, compose existing primitives, try to break the design and simplify. A design-only request ends with a recommendation, evidence and open questions. Keep experiments isolated.
- **Engineering** for implementing or migrating an agreed contract. Audit real usage, specify observable behavior, implement, verify, measure relevant costs and migrate within scope. Reopen Discovery if a real use case contradicts the contract.

For API facts consult the `reatom` skill and relevant `reatom-async` or `reatom-jsx` references. Check the target version before relying on implementation details. Use `reatom-review` for a requested code review.

## Zen rubric

Reatom builds its public API by six rules (handbook, History page):

- **Primitives outperform frameworks**
- **Composition beats configuration**
- **Explicit specifics, implicit generics**
- **Compatibility worth complexity**
- **Easy to use, hard to misuse**
- **Hardest solved, rest resolved**

Use these questions to identify concrete trade-offs. Cite the call site or observation that matters.

| Rule                                  | Ask                                                                     | Fails when                                                                           |
| ------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Primitives outperform frameworks      | Does a library or platform primitive already do this?                   | The tool recreates a lifecycle that a host primitive already manages                 |
| Composition beats configuration       | Does it compose with existing APIs as they are?                         | Call sites need a combiner (`mergeRefs`, `composeHandlers`) or a growing options bag |
| Explicit specifics, implicit generics | Is what differs per call site written plainly, and what repeats hidden? | The specific part goes into a config call while the plumbing repeats at every site   |
| Compatibility worth complexity        | Does native code from DevTools, docs, or another codebase drop in?      | Users translate native code into the helper's dialect                                |
| Easy to use, hard to misuse           | What happens on a forgotten step or a misspelled name?                  | Silence: a dead handler, a fallback value, no warning                                |
| Hardest solved, rest resolved         | Who solves the hard part, the library or each user?                     | Lifecycle, cancellation, or context is left to userland                              |

The most common failure inverts the third rule: the specific part (the key, the delay, the condition) disappears into a config call, and the generic part (cleanup, context, cancellation) is copied to every call site.

### Three additional design heuristics

Use these alongside the six handbook rules. They are working heuristics for this skill.

- **The best abstraction makes the problem disappear.** Which requirement vanishes if the same computation can run where each value already lives?
- **Extend what already exists.** What object already represents this operation at precisely the lifetime the user needs?
- **Make the fastest correct path the easiest one.** Which waits, subscriptions and allocations can disappear without weakening correctness? Which mistakes can the library prevent by construction?

## Discovery

### Dream API first

Write the smallest application code you would want to read if the library could already support it. Temporarily set implementation limits aside. Keep the author's explicit constraints. Start with their example when available. For a large feature also write a demanding use case with real dependencies, nesting or concurrent calls. Label imagined APIs as proposals.

Before choosing an implementation, explain the observable result, who owns each effect, and what the caller should never have to coordinate. Preserve this example as a test of every revision. If a candidate adds ceremony, identify the guarantee it buys.

### Question the problem

Separate the user's goal from their suggested mechanism and your own assumptions. Remove one assumption at a time. Try solving the problem with no new API. For example, when a client and server can both apply a debit from the same starting state and validated arguments, sending the command can eliminate atom replication. Different starting states still require a recovery story.

Draw the boundary early. **Core** holds the smallest useful behavior and its correctness guarantees. **Extensions** can build on that contract independently. **Non-goals** stay outside this design. Test one plausible extension on paper before adding hooks for it. In the debit example, safe refusal handling belongs in the core. Server push can be separate. Offline conflict resolution can stay out of scope.

### Compose independent choices

Look for dimensions hiding inside competing modes. Ask whether ordinary language features and existing Reatom primitives already express every meaningful combination. Reject combinations that break an invariant and explain why.

For example, consider a **proposed** shared action that starts local work and one server request. An action already represents all calls in a context. Its returned promise already represents one invocation. Put aggregate state on the former and per-call operations on the latter.

```ts
const call = save(draft)
```

| What this caller needs | Choose one continuation                      |
| ---------------------- | -------------------------------------------- |
| Neither result         | Continue immediately                         |
| Local result           | `await wrap(call)`                           |
| Server result          | `await wrap(call.sync)`                      |
| Both results           | `await wrap(Promise.all([call, call.sync]))` |

This gives four behaviors without a mode enum or an extra invocation. In this proposal `save.sync.pending()` counts outstanding server calls. It cannot identify which one finished. Read `.sync` on the original promise before wrapping it. Verify the final promise after middleware replacement. Define how ignored rejections, cancellation and late failures are handled. Use `Promise.allSettled` when both outcomes are required even on failure.

Apply the same reasoning to a plain atom, a row reference or a native event. Prefer an extension when the object's meaning and lifetime survive. Choose a separate object when ownership differs or extending it would violate its existing contract.

### Find the smallest sufficient mechanism

Compare genuinely different approaches when a trade-off remains. Follow each from the application code down to the actual operations, ownership, failure behavior and cost. Stop when one satisfies the constraints and survives the difficult example. Keep the strongest objection to the preferred approach.

Consider a hypothetical global hotkey registry. Users want a shortcut that works while a palette is connected and disappears when it disconnects. Explicit removal, a registry keyed by component and a wrapper component all recreate listener cleanup. Reatom's `onEvent` already removes a listener when its abort scope ends. First check whether the browser handles the shortcut itself.

| Mechanism                       | Fit                                                            |
| ------------------------------- | -------------------------------------------------------------- |
| Modal `<dialog>`                | Escape closes it and fires `close`                             |
| `<form>` implicit submission    | Enter in a text field submits                                  |
| `accesskey`                     | Per element, with a browser-defined modifier; hard to discover |
| `onEvent(window, 'keydown', …)` | Global shortcuts with abort-scoped cleanup and Reatom context  |

1. Name the direction the data flows: within one unit, parent to children, children to parent, or external source to state. Keyboard shortcuts flow from an external source to state.
2. Compare the relevant mechanisms for that direction, including platform and language features, plus the library's own props, hooks, extensions, and internal walks. In core Reatom that includes `withConnectHook` for lazy lifecycle, `variable` for values scoped to a call tree, `abortVar` for cancellation, and `.extend` for grouping.
3. Ask whether the problem exists without the edge case. Debouncing a filter over 200 local items is unnecessary, because filtering them in a `computed` is cheap. Only the remote search needs a delay, and that is `await wrap(sleep(300))` inside its async computed.
4. Compare a JavaScript reimplementation with the host mechanism on timing windows, SSR and first paint, scope changes, per-instance work, and deleted code. Name the argument that decides.
5. Measure performance before arguing it. "One shared listener beats one per feature" needs a profile at real sizes; when the difference is invisible, drop it as an argument.

Search ladder, cheapest first. Stop at the first rung that holds:

1. **Nothing.** The real scope does not need a tool.
2. **Ownership.** Move the code to the module that owns the state or markup.
3. **Host mechanism.** The platform or language already does it.
4. **Existing library feature.** A prop, hook, extension, or internal walk already does it.
5. **Thin helper.** Names, conditions, and types over rung 3 or 4.
6. **New runtime feature.** Describe the new guarantee, its misuse cases and the unresolved semantics.

The hotkey registry sat at rung 6: a runtime with its own lifecycle. After the step back, the Escape and Enter call sites dropped to rung 3, lifecycle and context went to rung 4 (`onEvent` inside a connect hook), and the only new code is a rung 5 factory, `reatomHotkey()`, that turns a key combo into a Reatom action. Consumers use `take`, `getCalls`, and hooks they already know.

### Counterexample-driven design

Try to invalidate the leading design before adding features to it. Pick the most consequential failure the ordinary example hides. For a large design, try different perspectives such as a product author composing helpers, a scheduler reordering continuations and a caller combining unrelated extensions. When independent review is requested, give reviewers the public contract and a realistic task without disclosing the expected failure.

- Put the operation behind an ordinary helper, then nest it inside another instance. Count external effects. Identify the owner of dispatch, cancellation, rollback and each returned value.
- For concurrency, use controlled promises and fresh Reatom contexts. Reverse completions, fail after local success, cancel during a wait and let a stale continuation resume. Trace **reads as well as writes**, including values captured before an await.
- Try plausible extension orders. Check for replaced promises, lost properties, type widening and stale hooks. For a trust boundary, identify the authoritative state and test the invariant with invalid inputs.
- Run the smallest executable reproduction that distinguishes the designs when feasible. Record the expected result, observed result and mechanism. Label simulations and untested assumptions explicitly.

**Control experiment.** Repeat the failing example without the new abstraction, keeping inputs and timing equivalent. If the failure remains, identify what the new API promised before assigning responsibility. If the design introduces the failure or promises to prevent it, fix the contract or implementation. Otherwise show how application code expresses the dependency. If the same plumbing recurs across callers, reconsider ownership.

For example, a pricing action reads a discount of 0, awaits a tariff, then writes a quote. A concurrent coupon action sets the discount to 20 during the wait. The quote is 100 instead of 80 even though the discount was written first. This also happens with plain actions. Await coupon application before starting the dependent read. A queue that orders only final writes cannot repair a stale read.

After each counterexample, remove any API surface the fix made unnecessary. For design-only work, stop once the application example, guarantees, limits and remaining decisions are clear.

## Engineering

### Frame and audit

- Preserve explicit author constraints and distinguish them from assumptions. State the observable contract, default behavior, failure semantics and compatibility promises before implementation.
- Split call sites by the job they do and route each kind to the mechanism that fits it. Of 14 `hotkeys.register` calls, 5 close dialogs on Escape and 2 submit forms on Enter. A modal `<dialog>` already closes on Escape, and a `<form>` with a submit button already submits on Enter in a text field, so only the 7 global shortcuts stay in scope. In core Reatom, derived state goes to `computed`, queries to `computed` + `withAsyncData`, commands to `action` + `withAsync`, and external push to `reatomObservable` or `onEvent`. A call site of another kind leaves the tool's scope instead of shaping its API.
- Decide where the fix lives: app code, a library helper, or the library runtime. Generalize when the same responsibility recurs across callers or a shared guarantee requires it.

Audit usage per API member, not per helper:

```bash
rg --only-matching --no-filename --no-line-number '\bhotkeys\.\w+' src | sort | uniq -c | sort -rn
```

- Treat skew as a lead. Fourteen registrations and three explicit removals warrant checking whether an enclosing scope disposes of the rest. Counts alone cannot prove a leak.
- Record the shapes the tool forces (a `wrap` around every handler, a growing options bag) and the leftovers it cannot remove.
- Try one representative migration and one difficult case before rolling out a new pattern. Revisit the contract if either needs an escape hatch.

### Mentally debug the tool

Trace a representative call to what the host actually executes. Use relevant prompts from this sheet.

```markdown
- Tool: name and signature
- Call site: one real call site, copied
- Emits: the exact output, expanded until the host sees it
- Lifecycle: creation → connect → update → scope change → disconnect; what starts it (call, first subscriber, mount) and what cleans up
- Reatom frame: which frame runs it, what aborts it, which context or document owns its state
- Cost: observers, subscriptions, listeners, or rules per site × audited site count
- Forgotten step: error, DEBUG warning, or silence
- Misspelled name or value: type error, runtime error, or silence
- No provider or no subscriber: what renders or runs
- Defined twice: same definition (HMR, duplicated package), conflicting definition
- Elsewhere: second context, second document, server, tests in Node, older engines and build targets
- Copy-paste: does native code from DevTools or docs drop in
- Reads like: does the call site read like its output
```

The registry's sheet, abridged:

- Emits: one shared `keydown` listener on `window`, plus one map entry per `register`.
- Lifecycle: entries live until `unregister`; the listener lives forever.
- Reatom frame: handlers run inside the listener, outside any frame, unless each call site wraps them.
- Forgotten step: without `unregister`, the handler keeps firing after its screen closes. Silence.
- Misspelled combo: `'mod+kk'` never matches. Silence.
- Defined twice: HMR re-runs the module and registers the combo again, so the handler fires twice.
- Elsewhere: a popup window gets no listener; tests share the module-level map.

Rules for the sheet:

- Expand all the way to what the host runs. Lifecycle, ordering, and context bugs exist only there.
- For a core extension or factory, the lifecycle line covers `.extend` order and key collisions, which hooks fire (connect, change, call), whether the unit is lazy (`computed`) or eager (`effect`), and what aborts its async work.
- Investigate silent failures. Distinguish deliberate no-ops from violated guarantees.
- Mark observations as verified or assumed. Tie meaningful rubric findings to a concrete call site or trace.

### Verify and decide

- Identify what can fail at definition time, what the type system can reject and what needs runtime validation. For each safety claim, name the invariant and a test that would catch a violation.
- Follow the critical path. Distinguish waits required by data dependencies from incidental serialization. Check whether independent work can overlap and whether the unused feature costs anything.
- Check the tool through the code path the library uses: dispatch real events at `window` and let the connect hook deliver them. Consumers of the tool can then be tested by calling the action directly.
- Record relevant versions and environment. For platform-dependent claims, date the evidence and explain fallback behavior.
- For benchmarks, record the size, the number of runs, the statistic, and the engine.
- Check that each type test fails on the mistake it claims to catch. For a signature accepting arbitrary strings, test a malformed shortcut at runtime. Use `@ts-expect-error` for a statically invalid argument such as `reatomHotkey(42)`.

When the choice turns on how to read a constraint, present the evidence and both readings and let the author rule. Do not reinterpret a constraint silently. Under a "no global listeners" rule, is one `onEvent(window, 'keydown', …)` per feature, removed on disconnect, a global listener? Both readings are defensible, so the author decides.

### Implement the tool

1. **Produce a primitive, not a protocol.** The best output is a unit the library already knows how to consume: an atom, an action, a computed. Then every general method works on it (`take`, `effect`, `getCalls`, `withCallHook`, `ifChanged`, logs, tests), and the tool needs no `register` / `subscribe` / callback API of its own. `reatomHotkey('mod+k')` is an action, so waiting for a shortcut is `await wrap(take(paletteHotkey))`, and nothing about hotkeys has to be learned on the consumer side.
2. **Emit values, don't wrap code.** When the product is a plain value (a URL, a name, a props object), return it for native code instead of taking the user's code as an argument. `route.path(params)` returns a string for a native `href`: middle-click, copy link, and keyboard navigation keep working, and `urlAtom` still intercepts the click for SPA navigation.
3. **One declaration feeds both sides.** `reatomRoute('users/:userId')` builds URLs with `.path({ userId })` and parses them with `route()`, so renaming the param is a type error on both sides. `reatomHotkey('mod+k')` feeds both the event and the menu label, so the hint cannot drift from the binding.
4. **Name methods after what they return or do.** `route.path()` returns a path and `route.go()` navigates. Reject names that hide which one happens (`route.to()`), read as a boolean but return something else, or take a name the platform may claim later.
5. **Validate at definition time.** `reatomHotkey('mod+kk')` throws when it is defined, naming the combo, so tests fail too, instead of shipping a shortcut that never fires.
6. **Guard global registries.** Namespace the keys. Share the registry across package copies (for example under a namespaced key on `globalThis`), because package managers do not always dedupe Reatom packages. Accept the same definition twice (HMR re-runs modules) and throw on a conflicting one, naming both definitions.
7. **Prefer the declarative form when it deletes code.** `AbortSignal.timeout(5000)` replaces a timer, an `abort()` call, and the `clearTimeout` in cleanup. `onEvent` inside an abort scope replaces `addEventListener`, `removeEventListener`, and a `dispose()` method.
8. **Scope state like the resource it tracks.** A module-level `Map` cache is shared by every `context.start()`, so SSR requests and test cases see each other's entries. An atom holding the map is per context. Test with two contexts.
9. **Add sugar on demand, as an exact desugaring.** `withDisconnectHook(cb)` is exactly `withConnectHook(() => () => cb())`. Add sugar only when real call sites repeat the long form.
10. **Stay deletable.** A helper that fills a platform gap should mirror the platform signature, so the native call can replace it by a rename: a `withResolvers()` helper returns `{ promise, resolve, reject }`, like `Promise.withResolvers()`.
11. **Follow Reatom naming.** Use `reatom*` when the product is a model of atoms and actions (`reatomClassName` returns a computed, `reatomHotkey` an action), `with*` for extensions, and a plain name when the product is a value (`css` returns a string). Group related methods on the returned object, as `reatomBoolean` and `reatomRoute` do, instead of exporting siblings.
12. **Accept the object callers already hold.** When call sites hold an object reference (item, row, field, job, DOM element), accept it directly instead of indices, string IDs, paths, or lookup maps. See [Object-as-handle](#object-as-handle-identity-based-apis).

### Worked example: autosave

Imagine an editor whose author wants `draft.extend(withAutosave(save))`. Test the meaning of “saved” before designing that extension. A user edits the draft again while the first write is pending. Clearing a dirty flag on every successful response would hide the second edit.

Start with ordinary Reatom primitives. This model assumes one writer, one save in flight and a server that stores the supplied text unchanged.

```ts
import { action, atom, computed, withAsync, wrap } from '@reatom/core'

export function reatomDraft(
  initial: string,
  persist: (text: string) => Promise<void>,
) {
  const draft = atom(initial, 'editor.draft')
  const saved = atom(initial, 'editor.saved')
  const dirty = computed(() => draft() !== saved(), 'editor.dirty')
  const save = action(async () => {
    const snapshot = draft()
    await wrap(persist(snapshot))
    saved.set(snapshot)
  }, 'editor.save').extend(withAsync())

  return { draft, dirty, save }
}
```

Hold the write of A open, edit to B, then acknowledge A. Expect `dirty()` to stay true. On failure the previous saved text survives. No extension was needed to express this invariant.

Now allow concurrent saves. If B commits before A, what is the server's final value? Ignoring an old response can protect the UI while leaving stale data on the server. Decide whether to serialize writes or use revision checks. Only then factor out recurring scheduling, flush and cancellation behavior. Keep the product's definition of a successful save explicit.

## Object-as-handle (identity-based APIs)

**The object is its own handle.** Trace what the caller already holds. Within the same process, do not trade a live object reference back into a numeric index, string ID, field path, `data-*` attribute, or parallel lookup map just so another function can look up the same object again.

Linked lists are only one example. The pattern rests on three independent techniques:

- **Direct reference as API parameter and membership key:** pass the object itself (`select(item)`, `cancel(job)`, `focusField(field)`, `list.swap(a, b)`) and store membership in `Set<T>` or `WeakMap<T, Meta>` — for selection, focus, expanded tree nodes, open toasts/modals, or DOM observer targets (`WeakMap<Element, Model>` instead of `el.dataset.id`).
- **Intrusive metadata slots:** attach hidden `Symbol`-keyed state directly to the object when it belongs to one dominant structure — intrusive `prev`/`next` links in `reatomLinkedList`, a verified position slot on items in a frequently reordered plain array (`items[item[slot]] === item`), or a direct `job.worker` link on a queued task.
- **Object as its own protocol / capability:** let the object carry its own lifecycle or listener interface — a queued `Job` implementing `EventListener` (`handleEvent`) for `AbortSignal` with zero per-job closure allocation, a returned `Promise` carrying per-call continuations (`call.sync`), or a toast handle exposing `dismiss()`.

```ts
// List operations without indexOf
list.swap(a, b)
const prev = getListPrev(list, row)
if (prev) list.swap(prev, row)

// Selection, queues, and DOM observers without ID maps
selected.toggle(item)
observerTargetModel.get(entry.target)
signal.addEventListener('abort', job) // job implements handleEvent()
```

### Relationship to Atomization

**Atomization** lives _inside_ the entity: mutable fields become atoms so editing a property keeps the same object reference instead of cloning. **Object-as-handle** lives _outside_ the entity: containers, observers, and actions accept and index by that reference instead of `id` or `index`.

They reinforce each other on editable domain models, yet remain independent:

- OaH does **not** require per-item atoms — it works on lightweight plain records in large collections (where 10k per-item atoms would bloat memory), queue jobs, promises, and DOM elements.
- Atomized models still lose ergonomics and performance when wrapped in index- or ID-based APIs.

### Boundaries

- **Process boundaries:** URLs, `localStorage`, network payloads, and `postMessage` still need IDs or keys (`key` + `list.map()`). Resolve an external ID to an object once at the boundary, then pass the handle inside the model.
- **Immutable value objects:** recreating `{ ...item, title }` on every edit breaks object identity; use [Atomization](../../docs/src/content/docs/handbook/atomization.md) for mutable entities that act as handles.
- **Multiple simultaneous orderings:** one intrusive `Symbol` slot belongs to one active ordering. When the same objects appear in multiple concurrent sorts or projections, keep a `WeakMap` or `Map` per view.
- **Scoped lifetimes:** a [computed factory](../../docs/src/content/docs/handbook/computed-factory.md) bounds handle lifetime across scope changes; read through the factory and guard async work (`withAbort()`) from landing in a new generation.

## Migration and delivery

- Migrate the requested call sites, rerun the usage audit and verify the affected behavior in the host app or package. Explain remaining uses and any unverified paths.
- Retire obsolete internal code within scope. Preserve compatibility for published APIs and document migration when changing them.
- Update the relevant public documentation. Keep unrelated fixes separate.

## Smells

| Signal                                                                               | Usually means                                            |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| The designed entry point is unused and an escape hatch carries the load              | The tool solves a different problem than designed        |
| A combiner appears (`mergeRefs`, `composeHandlers`)                                  | The tool does not compose with the existing API          |
| User code goes in as nested string or callback arguments                             | Specifics wrapped, generics repeated                     |
| Every call site repeats the same plumbing (`wrap`, cleanup)                          | The tool skipped the hard part                           |
| The tool has its own `register` / `subscribe` / `on` API                             | It should be an atom or action, so general methods apply |
| One listener, observer, or subscription per call site for shared state               | A host mechanism is being rebuilt                        |
| A forgotten step or misspelled value fails silently                                  | Needs types, a DEBUG check, or a structural guarantee    |
| Native code must be translated into the helper's dialect                             | Compatibility is lost                                    |
| A module configures behavior for state it does not own                               | Ownership problem                                        |
| Workarounds remain that the tool cannot remove                                       | The real problem is elsewhere                            |
| `let done = false` in a closure, or a module-level cache                             | Breaks with a second context, document, or package copy  |
| Callers convert a held object to an index, ID, or path (`indexOf`, `Map`, `data-id`) | The API discards identity the caller already has         |
| A rejected option returns under a new name                                           | The log lacks rejection reasons                          |

## Design log

When a log is requested or the decision needs a lasting record, keep it near the affected code. Use only relevant sections. For a small choice a worked example and a short rationale can suffice.

- **Goal and ideal usage.** Include a normal case, a difficult case and the author's constraints.
- **Boundary.** Separate core guarantees, optional extensions and non-goals.
- **Decision.** Explain why the chosen primitive fits. Record meaningful alternatives and the evidence that ruled them out.
- **Counterexample.** Show the failing sequence, control experiment, owner of the fix and remaining risks.
- **Status.** Distinguish shipped behavior, proposals, simulated checks and open questions. Include migration and verification details when implemented.
- **Revisions.** Mark superseded decisions and explain what changed the conclusion.
