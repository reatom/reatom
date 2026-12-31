import { _createGlobal } from './globalStore'

export interface PendingSleep {
  /** A plain consumer has come, it can't leave: the timer must run to the end. */
  pin: () => void
  /** Adds a consumer that can leave. Returns nothing if the time is over. */
  join: () => undefined | { promise: Promise<unknown>; leave: () => void }
}

/**
 * Shared by all copies of core, so `wrap` of one build knows `sleep` of
 * another.
 */
export const pendingSleeps = /* @__PURE__ */ _createGlobal(
  'pendingSleeps',
  () => new WeakMap<Promise<unknown>, PendingSleep>(),
)

let sleepPrototype: undefined | null | object

/**
 * `await`, `then` and `Promise.all/race/resolve` read `constructor` of a
 * promise first, so this getter sees each plain consumer and changes nothing
 * for it.
 *
 * It is not an own property of the promise: V8 would then turn off its fast
 * path for every promise in the process.
 *
 * Returns `null` if `Promise` is a polyfill that does not read `constructor`.
 */
export const getSleepPrototype = (): null | object => {
  if (sleepPrototype === undefined) {
    let prototype = Object.create(Promise.prototype, {
      constructor: {
        get(this: Promise<unknown>) {
          pendingSleeps.get(this)?.pin()
          return Promise
        },
      },
    })
    sleepPrototype = null

    let probe = Object.setPrototypeOf(Promise.resolve(), prototype)
    pendingSleeps.set(probe, {
      pin: () => (sleepPrototype = prototype),
      join: () => undefined,
    })
    probe.then()
  }
  return sleepPrototype!
}
