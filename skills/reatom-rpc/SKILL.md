---
name: reatom-rpc
description: Design, port, implement or review same-file RPC with Reatom v1001. Use for guarded server actions, shared optimistic actions, withSync, serverInvariant, SERVER blocks, ordered commands, rollback and separate local and remote promises. Ordinary local async state needs only Reatom.
---

# Reatom RPC

Write an action once. Shared code runs in the browser and on the server. Keep private checks and effects on the server. Most state transitions need **zero atom traffic**. Send the command arguments and return its outcome. Treat the server as authoritative. This design covers a live session. Independent server pushes, CRDT merging and recovering outstanding waits across restarts are separate work.

## Choose the contract before writing code

1. Inspect the target project's dependencies, runtime, bundler, server route, auth boundary and existing action declarations. Search for `withSync`, `serverInvariant`, `createSyncHandler` and the client transform. Verify their actual types. The application adapter provides the RPC helpers in this skill. Import Reatom primitives from `@reatom/core`.
2. For guarded actions, follow **Guarded RPC**. For a request to build the isomorphic engine, also follow **Shared execution**. For a review, trace a command through both builds and run the relevant **Failure probes**. Keep changes within the requested scope.
3. Identify the owner of each effect. Write down what happens once per browser call, once per server transaction and in each context. Determine which data must be trusted, which async steps depend on earlier reads and which outcome the caller needs. Avoid introducing sync for ordinary local state.
4. Preserve the target's framework and route conventions. The examples below use Astro, Vite, TypeScript and Reatom 1001.3.0. In the Reatom checkout, under `packages/core/src/` inspect `core/action.ts`, `core/extend.ts`, `async/withAsync.ts`, `extensions/withAbort.ts` and `methods/{variable,transaction,wrap}.ts` when behavior depends on extension order.

| Guarded RPC adapter                                  | Proposed shared execution                                      |
| ---------------------------------------------------- | -------------------------------------------------------------- |
| `serverInvariant()` guards the whole action          | `if (SERVER())` guards a block inside a shared action          |
| `await wrap(save())` waits for the server            | A shared call has a local promise and `save().sync`            |
| `save.pending()` follows that RPC with `withAsync()` | Separate `save.sync.pending()`                                 |
| Plain atoms and explicit action arguments            | `withSync()` on atoms, automatic rollback and ordered commands |

## Guarded RPC

### Locate or build the adapter

Use the target project's RPC adapter if it implements the required contract. For a new implementation, separate the runtime, the client build transform and the server route. The examples below use `src/lib/sync.ts` for the runtime and `src/lib/sync-plugin.ts` for the transform. Adapt those example paths and imports to the target project. Keep the server registry and authorization policy out of browser modules.

- **Declaration.** Export a named async action from a `*.sync.ts` module. Attach `withSync()` first. Preserve the target reference, arguments and inferred promise result. Reject synchronous actions, atoms in guarded mode, generated names and duplicate public names. Mark actions in a `WeakMap`. Build a server registry from explicitly included marked exports. Never resolve arbitrary modules or properties from a request.
- **Middleware.** Use `withActionMiddleware` to call `next(...params)` when already executing on the server. In the browser send one request instead of calling the guarded body. Detect the server from the execution environment or the server request variable. A request parameter cannot choose the runtime.
- **Build.** Keep `serverInvariant();` as the first standalone statement. It throws if reached in the browser. In Vite, use a client-only pre-transform that inserts a return after the guard in the client build. Require every guard to be recognized. Allowlist runtime imports, allow erased type imports, and dynamically import private modules only after the guard with `await wrap(import(...))`. Prefer syntax-aware matching so comments and strings cannot be mistaken for guards. Check dev module loading and inspect production chunks and public source maps for private dependencies. A guard alone cannot remove a top-level import.
- **Wire.** In this example the client sends a POST to `/api/sync/${encodeURIComponent(name)}` with a devalue-encoded argument array and `Content-Type: application/json`. Use matching `stringify` and `parse` from `devalue` on both sides. The examples assume `devalue@^5.9.0`. Validate media type, enforce the 64 KiB limit while streaming, reject malformed or non-array input and unknown actions. Encode the resolved result, including `undefined`, with the same codec. Set `Cache-Control: no-store`.
- **Request.** Use a fresh `context.start` and a request-bound abort controller for each invocation. Scope the request with `syncRequestVar.run(request, ...)`. Authorize the requested action, validate the tuple via `params` and check object-level permission and domain preconditions before effects. Pass validated arguments to the registered action. Server entry from SSR should use the same authorized executor in process. Plain direct action calls skip handler hooks. Keep business checks effective on internal calls too.
- **Errors.** Distinguish intentional public `SyncError` responses from aborts and `SyncTransportError`. The example protocol uses `{ error }` for public failures and status 499 with `{ abort }` on cancellation. Mask unexpected errors and log a request ID on the server. Keep the client's fallback message safe. Wire fetch to `abortVar.subscribe()` and release subscriptions and disconnect listeners in `finally`. Cancellation cannot prove a mutation failed.
- **Reatom.** Use `await wrap(promise)` at async boundaries that continue working in the Reatom context. Use `wrap(fn)` for callbacks invoked outside the frame. Avoid module-level mutable request state. An ordinary `action(...).extend(withAsync())` can coordinate guarded calls and update plain atoms.

### Minimal integration with the adapter present

Register the plugin in the Vite config. For an Astro project keep the server adapter and existing plugins.

```js
import { serverInvariantPlugin } from './src/lib/sync-plugin.ts'

const rpcPlugin = serverInvariantPlugin({
  allowedImports: ['@reatom/core', './sync.ts'],
})
```

Include `rpcPlugin` in `vite.plugins`. The plugin recognizes files ending in `.sync.ts`. Keep server dependencies behind the guard with dynamic imports. The transform depends on the standalone guard syntax shown below.

### Declare a public action

Create `src/lib/demo.sync.ts`. This example returns the HTTP method from the request context, so a browser can verify that the server actually ran the body.

```ts
import { action, withAsync } from '@reatom/core'
import { serverInvariant, SyncError, syncRequestVar, withSync } from './sync.ts'

export const greet = action(async (name: string) => {
  serverInvariant()
  if (typeof name !== 'string' || !name.trim() || name.length > 80) {
    throw new SyncError('Invalid name', 400)
  }
  return {
    greeting: 'Hello ' + name.trim(),
    method: syncRequestVar.require().method,
  }
}, 'demo.greet').extend(withSync(), withAsync())
```

### Expose one endpoint

Create `src/pages/api/sync/[name].ts`. Register only the public demo module. The path must match `SYNC_ENDPOINT`.

```ts
import type { APIRoute } from 'astro'
import * as demo from '../../../lib/demo.sync.ts'
import { createSyncHandler } from '../../../lib/sync.ts'

export const prerender = false
const handle = createSyncHandler({ demo })
export const POST: APIRoute = ({ request, params }) =>
  handle(request, params.name ?? '')
```

For protected actions implement the `authorize` hook before registering them. The `access` option is metadata. The application supplies enforcement. Use the authorized executor for request-bound calls during SSR. A direct server call skips the handler and does not create a request context.

### Call it in the browser

Put this in a client module such as `src/lib/demo-client.ts` and invoke `submit('Ada')` from a browser event in a Reatom context. The caller owns the atom. The guarded action owns the server work.

```ts
import { action, atom, withAsync, wrap } from '@reatom/core'
import { greet } from './demo.sync.ts'

export const message = atom('', 'demo.message')

export const submit = action(async (name: string) => {
  const result = await wrap(greet(name))
  message.set(result.greeting)
  return result.method
}, 'demo.submit').extend(withAsync())
```

Check for one POST to `/api/sync/demo.greet`, a resolved value of `'POST'` and `message() === 'Hello Ada'`. An empty name should reject with status 400 and leave the last greeting untouched. Read `greet.pending()` and `greet.error()` for the RPC. Before publishing, verify that server-only imports are absent from the client build.

## Shared execution

The rest of the design describes the proposed engine. Implement only the pieces requested. When adapting the guarded implementation, retain its existing promise behavior and client build checks for guarded modules. Distinguish an explicit shared action from an unrecognized guard. Fail closed if a server boundary cannot be compiled safely.

## One call, two promises

For a top-level shared action, `save()` starts local work and one RPC. The returned promise settles with the local result. Its `.sync` property is available immediately and holds the server promise for **that invocation**. Reading it never starts work.

```ts
const call = save()
await wrap(call) // Local work is done. The server may still be busy.
await wrap(call.sync) // Observe the server result of the same call.
```

Choose what the caller needs to wait for. Each row makes exactly one call.

| Caller needs     | Expression                                                                     |
| ---------------- | ------------------------------------------------------------------------------ |
| Neither result   | `void save()`                                                                  |
| Local work only  | `await wrap(save())`                                                           |
| Server work only | `await wrap(save().sync)`                                                      |
| Both results     | `const call = save()` followed by `await wrap(Promise.all([call, call.sync]))` |

`Promise.all` rejects on the first failure. Use `Promise.allSettled([call, call.sync])` inside `wrap` when both outcomes matter. Keep the original promise if the second wait is conditional. `wrap(call)`, `call.then(...)` and an `async` function forwarding the result each produce a new promise without `.sync`. Calling `save()` again submits another operation.

### What the UI observes

| Shared action with `.extend(withSync(), withAsync())` | Local execution  | Server execution      |
| ----------------------------------------------------- | ---------------- | --------------------- |
| Promise for one invocation                            | `call`           | `call.sync`           |
| Unfinished calls in this Reatom context               | `save.pending()` | `save.sync.pending()` |
| Error state in this Reatom context                    | `save.error()`   | `save.sync.error()`   |

For example, saving a document can include an asynchronous write to a browser cache. The editor can close when that write finishes while a “Saving to server” indicator follows `save.sync.pending()`. The server can also finish first. If two saves overlap and the second server response arrives first, only the second `.sync` settles and `save.sync.pending()` drops from two to one.

The local `withAsync()` hooks follow the local promise. A later server rejection cannot change a fulfilled local promise. It rejects `call.sync` and updates `save.sync.error()`. The runtime observes both promises even when the caller ignores one, so errors remain observable without unhandled rejections. Neither wait controls rollback.

## Composing actions

### Dependent calls from an ordinary action

The caller expresses local dependencies. If calculating a price reads the discount set by an asynchronous coupon lookup, wait for that lookup before starting the calculation.

```ts
const checkout = action(async () => {
  await wrap(applyCoupon())
  await wrap(calculatePrice())
  await wrap(confirmOrder())
}, 'shop.checkout').extend(withAsync())
```

Here the three children are shared actions. The ordinary wrapper has no `withSync()`, so each child starts its own RPC. Each await waits only for local work. Server requests can overlap. If the next step requires a server decision, capture that call and await its `.sync` too. A server queue cannot fix a value the browser read too early. The invoice probe below reproduces the race even without RPC.

### Nested calls from a shared action

Adding `withSync()` to the wrapper changes who sends the request. The outermost synced action owns one dispatch, one sequence number and the optimistic transaction. Set a Reatom variable such as `syncCallVar` around its body on each side. Descendants see it through ordinary helpers and `await wrap(...)`. A separate user action starts a new call even while this one is pending.

| Nested operation                      | Browser                                                          | Server                                                          |
| ------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------- |
| Ordinary helper                       | Run locally                                                      | Run locally                                                     |
| Shared action                         | Run the shared body and return its local promise. Skip dispatch. | Run the whole child in process. Await its result in the parent. |
| Guarded action inside `if (SERVER())` | Block removed                                                    | Run once in process with the required permission checks         |
| Guarded action in the shared path     | Proposed diagnostic before dispatch                              | Avoid this shape until the browser result is defined            |

Keep `syncCallVar` separate from `serverOnlyVar`. The first suppresses duplicate requests. The second protects marked setters. A shared child still needs to update local atoms.

**Open question.** A parent acknowledgement does not contain a child's return value. The proposed `SyncPromise<T>` contract below covers root calls. How to type and resolve a nested `child().sync` is undecided. For now, await the child's ordinary local promise inside the parent and await `parent().sync` at the call site for confirmation. If the browser needs a guarded result midway through the chain, use an ordinary wrapper with explicit RPC calls. See the double print probe below.

## One purchase, two executions of the same update

If a customer can edit `balance` in the browser, what protects the account? The server gets its own balance and validates the purchase. Only its decision can commit the charge.

This illustrative `shop.sync.ts` module assumes a price in integer cents and an account already loaded in each context.

```ts
import { action, atom, withAsync, wrap } from '@reatom/core'
import { SERVER, withSync } from './sync.ts'

type Item = { id: string; price: number }

export const balance = atom(0, 'shop.balance').extend(withSync())

export const buy = action(async (item: Item) => {
  if (SERVER()) {
    const { checkout } = await wrap(import('./checkout.ts'))
    await wrap(checkout(item))
  }

  balance.set((state) => state - item.price)
}, 'shop.buy').extend(withSync(), withAsync())
```

1. The browser calls `const purchase = buy({ id: 'film', price: 250 })`. The client build has removed the entire `if (SERVER())` block, including its import. The setter runs before `buy` returns. The displayed balance goes from 1,000 to 750 immediately.
2. The action arguments are `[{ id: 'film', price: 250 }]`. Ordering metadata travels separately. The server authenticates the request and, when its turn arrives, opens a transaction with the account's own current balance in a fresh Reatom context. `checkout` validates the item, checks the quoted price against the catalog and verifies available funds. It throws on a mismatch.
3. On success the server reaches the same setter. Starting from 1,000 it also computes 750. The storage adapter commits that debit once and only then acknowledges the call. `checkout` must not debit the account a second time. `purchase.sync` fulfills with `undefined`. The browser has no success handler that reapplies the debit.
4. On a confirmed refusal, the server skips the debit and the browser rolls back this purchase even if nobody awaited `purchase.sync`. An acknowledgement alone cannot detect or correct a different starting balance.

The account loader, storage transaction and `checkout` are illustrative application responsibilities. The request context must be initialized **before** entering the action. The browser never supplies the authoritative balance.

## Preserve the order of conflicting commands

Suppose the balance is 100. The user calls `deposit(50)` and immediately calls `buy(item)` for 120. The UI shows 150 and then 30. If the purchase request reaches the server first, a queue ordered by HTTP arrival would reject a valid purchase. A separate queue for each action name has the same problem.

**Proposed queue for the prototype**

1. Assign consecutive sequence numbers at invocation, before the first local await, within one live client session and account. Send the server-issued stream identifier and sequence alongside each RPC. Both local updates and both requests can start immediately. The application adds no `await`.
2. Authenticate the caller and derive the affected account on the server. If command 2 arrives before 1, hold it in a bounded buffer for that session and account, outside the account lock. All workers must agree on the next sequence number. A duplicate observes the original outcome if available. Otherwise report an unknown outcome and never execute it twice.
3. Serialize ready mutations to the same account across action names and sessions. Inside the transaction, read the latest committed state and check permissions and business rules again. Finish the commit or refusal of 1 before executing 2. A database lock or version check must protect the account across server workers. An in-memory queue alone only orders one process.
4. Advance past a definite refusal. Validate the next command against the actual state. If the deposit failed, the purchase sees 100 and fails too. If an operation depends on a specific prior result, check that precondition explicitly. Independent accounts can proceed in parallel.

Queue time counts toward `save.sync.pending()`. Each `call.sync` follows its own server outcome even if responses arrive out of order. The server need not wait for the browser to receive an acknowledgement. The request executor creates a fresh context per request, so ordering must span requests and cover the commit.

### Treat the sequence number as untrusted

The sequence preserves the declared order of an honest client. It cannot prove the order of clicks, authorize a transition or establish that a payment happened. In the example, `deposit(50)` requires independent server evidence of a settled deposit. Every order the server accepts must be safe under the [server's workflow rules](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html#preventing-out-of-order-api-execution).

- **Ownership.** Issue a separate stream per tab and account, bound to the authenticated session on the server. Verify that binding before allocating queue space or returning a stored result. The server owns the next expected number. An unknown or expired stream cannot reset it.
- **Admission.** Accept only positive safe integers within a small window starting at the expected number. Never advance to a number supplied by the caller. Bound active streams, buffered bytes, wait time and retained results per principal and globally. On a gap timeout close the affected stream and discard unexecuted commands. Other streams remain available.
- **Duplicates.** Identify a slot by stream and number. Bind it to the action and validated arguments. Identical repeats share the pending or recorded outcome. Reject different contents in the same slot. An old slot whose result expired must never run again. A new number can still describe the same purchase. Enforce business uniqueness separately, for example by order ID.
- **Commit.** Under the same transaction, check the expected number, record the terminal outcome, apply any database changes and advance by one. A business refusal consumes its slot. Invalid ordering metadata never does. Use [atomic deduplication](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/) and a stable business idempotency key for external payments. A local transaction cannot roll back an external charge.

**Simpler prototype option.** Keep local execution immediate and send only one conflicting command at a time per stream. The server then rejects future numbers without buffering. This costs a network round trip between submissions. The parallel design above keeps that delay off the submission path.

### When the client falls behind

For a definite refusal, undo the affected prediction if the remaining local state is known to be valid. If a sequence gap times out, a response is lost, a version check fails or later edits make rollback ambiguous, pause dependent writes. Reject unresolved waits with an explicit error and prevent late continuations from changing the refreshed state. A lost response leaves the commit uncertain.

Once outstanding mutations have a known outcome, reload the affected state through an authorized read and replace the local prediction. If the running client cannot recover safely, ask the user to reload the application or, as a last resort, restart the device. Startup must read fresh server state. Never resubmit an uncertain charge just to catch up.

## Two forms of server code

| Source                                         | Browser behavior                                     | What ordinary `withAsync()` tracks            |
| ---------------------------------------------- | ---------------------------------------------------- | --------------------------------------------- |
| `if (SERVER()) { … }` inside a shared action   | Run the remaining body immediately and dispatch once | The local promise, including any local awaits |
| `serverInvariant();` at the start of an action | Forward the call and skip the body                   | The server promise                            |

In `buy` the only `await` expressions disappear from the browser build. JavaScript still returns a promise from an `async` function. `buy.pending()` can briefly be nonzero until that promise settles. Only `buy.sync.pending()` spans the network wait. Keep the same callable type in both builds.

For a top-level guarded action in the proposed extension, `call` and `call.sync` share the same server outcome. With `withAsync()`, both pending counters reflect that one wait. The demo above keeps using `await wrap(greet(name))`. A guarded action that prepares scans can await the full job and return the files through that same promise. Returning a job ID would only wait for scheduling.

A server invocation runs the body once in process. Both waits observe that execution. Route request-bound server calls through the same authorization and validation hooks as HTTP calls. Direct invocation alone does not run the handler hooks.

## What `withSync()` does on an atom

Keep the same atom, value type and setter. Reads, subscriptions and `.set()` are local. Marking an atom opts its writes into two rules.

1. **Shared writes only.** Check `serverOnlyVar.has()` at the entry to the marked setter, before entering the atom's own frame. Reject a write from a guarded body or a server-only block, including through a helper or after `await wrap(...)`. Ordinary server-private atoms remain writable. Shared code after the block can write `balance`.
2. **Rollback per invocation.** Use Reatom's `withRollback()` and a transaction scoped to this call. Retain its undo operations past local fulfillment while the server decision is pending. A confirmed rejection closes that call's writes and rolls them back once. A late local continuation must not reapply a rejected debit. A local cache failure cannot undo an approved server charge. A disconnect or abort leaves the server outcome unknown. It is unsafe to retry a charge automatically.

`serverInvariant()` can set `serverOnlyVar` for the rest of the action. A boolean `SERVER()` cannot tell when its block ends. The server transform can scope the block with `serverOnlyVar.run(true, ...)` and restore the surrounding context on exit. The shared continuation runs outside that scope. There is no need to inspect or mutate `STACK`.

Reatom's default rollback restores the old value only if the current value still matches this transaction's write. Consider two predicted debits of 10 and 20 from 100. If the first refusal reaches the browser after the second confirmation, the correct balance is 80. The default leaves 70. An inverse delta is safe only when the two changes are known to be independent and additive. Otherwise reload the server balance.

## How to implement the call contract

```ts
type SyncPromise<T> = Promise<T> & { readonly sync: Promise<T> }
```

- **Types.** Preserve the argument tuple and inferred result `T`, including `void`. Replace the action's call signature with `Action<Params, SyncPromise<T>>` and retain its extension fields. The original signature in an intersection can still return a plain `Promise<T>`. Expose `pending` and `error` on `save.sync`. Keep `call.sync` an ordinary promise.
- **Dispatch.** The guarded middleware forwards every browser call. Have the build transform mark actions containing `if (SERVER())` as shared before removing those blocks and their imports from the client build. The marker tells the middleware to also run the remaining body locally. Capture the arguments before local code can mutate them. Keep the standalone guard and import checks. Fail the client build on an unrecognized server boundary.
- **Tracking.** Start one internal RPC action with `withAsync()` and keep its promise in a Reatom variable on the invocation frame. Expose the tracker's state as `save.sync`. Attach `.sync` as a read-only, non-enumerable property of the final per-call promise in `withMiddleware(..., 'read')`. Use a fresh promise if the body returns a shared or frozen promise. The transport serializes only the resolved server result.
- **Transactions.** Bind `transactionVar.rollback` to the invocation that recorded the writes. A rollback hook listening only to local `onReject` misses remote refusals after local success. Release the undo operations on confirmation. Keep the server wait independent of local settlement and of whether the caller reads `.sync`.

### Inputs, lifetime and cancellation

When a caller owns a value such as a selected location, pass it explicitly. Capture it before dispatch. Compare the current selection before applying late results. Treat the input as untrusted. Keep identity, permissions and authoritative balances on the server. Avoid implicit capture of all read atoms or accepting atom names from the network.

Use a distinct lifetime for the confirmation wait. In particular, `withAbort('finally')` can cancel children as soon as the local promise settles. Preserve explicit cancellation of the caller's wait. Surface an unknown outcome to reconciliation code even if Reatom suppresses aborts in the error atom. No automatic replay of ambiguous writes.

## Verification checklist

- Type-check valid argument tuples and payload inference. Include negative tests for wrong arguments, synchronous targets, loss of `.sync` through extension order and accidental nested `.sync.sync`. Keep the guarded-only atom rejection test until adding the proposed atom overload.
- Check browser dispatch, request-bound SSR, overlapping users and a direct call inside a server action. Count posts, shared setters and irreversible effects separately. Verify a client import never evaluates a private module.
- Exercise invalid input, insufficient permission, unauthenticated access, malformed responses, aborts, business refusal and disconnect after commit. Verify denial happens before private work. Inspect public errors for leaked details.
- With two pending calls, resolve local A and remote B first. Assert separate counts, results and error states. Confirm a remote refusal after local success rolls back only A. Reject before a delayed local setter and ensure the setter cannot resurrect the rejected prediction.
- Reverse request arrival and response arrival separately. Test a missing predecessor, conflicting reuse of a slot, simultaneous streams for one account, and independent accounts. Include the same business operation submitted under a fresh sequence number.
- Report which behavior was exercised against the real handler, which was simulated and which semantics remain open. Never report the proposed API as shipped from these examples alone.

## Failure probes

Each JavaScript block below runs independently with `node --input-type=module` on stdin in a project with `@reatom/core` and Node 24. They reproduce failures with real Reatom primitives, controlled promises and simulated infrastructure. Assertions deliberately describe the broken behavior. When testing a fix, change the relevant expectation to the intended outcome and verify the original scenario still fails without the fix.

### 1. A bundle prints twice, even with a perfect queue

A lab sells both individual prints and discounted bundles. Reordering the same photo is legitimate. In the proposed API, `bundle` is shared, `prepare` is an ordinary helper and `print` is a guarded RPC also used by a standalone button. Assume every browser call to a guarded action sends a request, even inside another shared action.

The server holds command 1 for the discount decision. Meanwhile, after asynchronous format checks, both browser helpers submit standalone commands 2 and 3. The simulation waits for all three submissions before releasing the decision. Each request gets a fresh context. The shared array represents the printer's durable job list.

| Decision on command 1 | Expected jobs | Actual jobs | Reason                                                                                     |
| --------------------- | ------------- | ----------- | ------------------------------------------------------------------------------------------ |
| Accept                | A, B          | A, B, A, B  | The server runs both nested calls in process, then handles the two client requests         |
| Refuse                | None          | A, B        | The queue advances past the refusal and the two standalone requests are individually valid |

All three commands have distinct sequence numbers. Deduplication by number cannot help. The displayed count below is the local prediction before any reconciliation. Rolling it back cannot recall a print.

```js
import assert from 'node:assert/strict'
import { action, atom, context, variable, withAsync, wrap } from '@reatom/core'

for (const approved of [true, false]) {
  await context.start(async () => {
    const server = variable('lab.server')
    const shown = atom(0, 'lab.shown')
    const printed = []
    const discount = Promise.withResolvers()
    const submitted = Promise.withResolvers()
    let count = 0
    let tail = Promise.resolve()

    function dispatch(fn, ...args) {
      const execute = wrap(() =>
        context.start(() => server.run(true, fn, ...args)),
      )
      const result = tail.then(execute)
      tail = result.catch(() => {})
      if (++count === 3) submitted.resolve()
      return result
    }

    const print = action(async (id) => {
      if (!server.has()) return dispatch(print, id)
      printed.push(id)
    }, 'lab.print').extend(withAsync())

    const prepare = action(async (id) => {
      await wrap(Promise.resolve()) // format check
      await wrap(print(id))
    }, 'lab.prepare').extend(withAsync())

    const bundle = action(async (ids) => {
      if (server.has() && !(await wrap(discount.promise)))
        throw Error('discount refused')
      await wrap(Promise.all(ids.map((id) => prepare(id))))
      shown.set((n) => n + ids.length)
    }, 'lab.bundle').extend(withAsync())

    const ids = ['A', 'B']
    const remote = dispatch(bundle, ids)
    const local = bundle(ids)
    await wrap(submitted.promise)
    discount.resolve(approved)
    const outcomes = await wrap(Promise.allSettled([local, remote]))
    assert.deepEqual(
      outcomes.map((x) => x.status),
      ['fulfilled', approved ? 'fulfilled' : 'rejected'],
    )
    assert.equal(shown(), 2)
    assert.deepEqual(printed, approved ? ['A', 'B', 'A', 'B'] : ['A', 'B'])
  })
}
```

**Proposed rule to test.** The root shared call owns dispatch. Carry that fact through ordinary helpers and `await wrap(...)` with a Reatom variable. Diagnose a nested guarded call in the browser before sending it. Silently skipping it would break code that needs its result. Here, split preparation from submission. Run all format checks first, then submit the batch in the server block after approval. Keep the standalone print button independent. Verify two jobs on approval, zero on refusal and one for a standalone click.

### 2. Identical write order, different invoices

A customer applies a coupon, requests a quote and confirms it. Both contexts start with the same values. A loads the coupon, B loads the catalog and reads the discount, C finishes loading the tariff and writes the quote, D issues the invoice. The loads differ only in timing.

| Execution           | Continuations | Discount read at B | Write order | Invoice |
| ------------------- | ------------- | ------------------ | ----------- | ------- |
| Server, sequential  | ABCD          | 20                 | ACD         | 80      |
| Browser, concurrent | BACD          | 0                  | ACD         | 100     |

Every promise fulfills. All counters return to zero. At B the browser saves the number 0 in a local variable. Updating the discount atom at A cannot change that variable. At C the browser subtracts 0 and the server subtracts 20. This race also occurs in a purely local application. The caller must express the dependency by awaiting the coupon before calculating the price.

```js
import assert from 'node:assert/strict'
import { action, atom, context, withAsync, wrap } from '@reatom/core'
import { setImmediate as tick } from 'node:timers/promises'

const run = (order, serial) =>
  context.start(async () => {
    const discount = atom(0, 'shop.discount')
    const quote = atom(100, 'shop.quote')
    const invoice = atom(0, 'shop.invoice')
    const gates = Object.fromEntries(
      [...order].map((k) => [k, Promise.withResolvers()]),
    )
    const writes = []

    const apply = action(async () => {
      await wrap(gates.A.promise)
      discount.set(20)
      writes.push('A')
    }, 'shop.apply').extend(withAsync())

    const price = action(async () => {
      await wrap(gates.B.promise)
      const rate = discount()
      await wrap(gates.C.promise)
      quote.set(100 - rate)
      writes.push('C')
    }, 'shop.price').extend(withAsync())

    const confirm = action(async () => {
      await wrap(gates.D.promise)
      invoice.set(quote())
      writes.push('D')
    }, 'shop.confirm').extend(withAsync())

    const checkout = action(async () => {
      await wrap(apply())
      await wrap(price())
      await wrap(confirm())
    }, 'shop.checkout').extend(withAsync())

    const done = serial
      ? checkout()
      : Promise.all([apply(), price(), confirm()])
    for (const step of order) {
      gates[step].resolve()
      await wrap(tick())
    }
    await wrap(done)
    assert.equal(apply.pending() + price.pending() + confirm.pending(), 0)
    return [invoice(), writes.join('')]
  })

function orders(s) {
  if (!s) return ['']
  return [...s].flatMap((k) => orders(s.replace(k, '')).map((rest) => k + rest))
}

const expected = await run('ABCD', true)
assert.deepEqual(expected, [80, 'ACD'])
assert.deepEqual(await run('BACD', false), [100, 'ACD'])
let divergent = 0
for (const order of orders('ABCD')) {
  assert.deepEqual(await run(order, true), expected)
  if (order.indexOf('B') < order.indexOf('C')) {
    const [total] = await run(order, false)
    if (total !== expected[0]) divergent++
  }
}
assert.equal(divergent, 11)
```

**Proposed rule to test.** Order dependent local reads after the preceding local work. The ordinary `checkout` action above waits only for local promises when those three leaf actions become shared RPCs. It does not await `.sync`. A business step that actually requires server approval must still check that approval on the server.

With parallel calls, 11 of the 12 possible continuation orders where B precedes C produce the wrong invoice. This counts schedules, not their probability. With `checkout`, all 24 orders of opening the four gates produce 80. Opening a gate early lets a later await complete immediately. It cannot reorder the sequential body.

### 3. Local cleanup cancels the server wait

Suppose a shared publish action starts its RPC as a child action in the same cancellation scope. The UI updates immediately. `withAbort('finally')` then cleans up child work as soon as the local promise settles. The simulated server receipt arrives one event-loop turn later.

```js
import assert from 'node:assert/strict'
import {
  action,
  atom,
  context,
  withAsync,
  withAbort,
  wrap,
  isAbort,
} from '@reatom/core'

await context.start(async () => {
  const receipt = Promise.withResolvers()
  const published = atom(false, 'lab.published')
  const send = action(async () => {
    return await wrap(receipt.promise)
  }, 'lab.send').extend(withAsync())
  let remote
  const publish = action(async () => {
    remote = send()
    published.set(true)
  }, 'lab.publish').extend(withAsync(), withAbort('finally'))
  await wrap(publish())
  await wrap(new Promise((resolve) => setImmediate(resolve)))
  receipt.resolve('committed')
  const [outcome] = await wrap(Promise.allSettled([remote]))
  assert.equal(published(), true)
  assert.equal(outcome.status, 'rejected')
  assert.ok(isAbort(outcome.reason))
  assert.equal(send.pending(), 0)
  assert.equal(send.error(), undefined)
})
```

The local publish succeeds. The child wait aborts, its pending count drops to zero and its error atom stays empty. This says nothing about whether the server committed. The example exercises cancellation of a wait, without simulating a database commit.

**Proposed rule to test.** Give the confirmation wait a lifetime independent of automatic local cleanup. Preserve explicit cancellation of the caller's wait and treat an interrupted confirmation as an unknown outcome. Check both cases separately. A UI that only reads pending and error cannot distinguish a successful confirmation from this abort.
