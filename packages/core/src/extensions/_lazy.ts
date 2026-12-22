import type { AtomLike } from '../core'
import { EXTENSIONS, ReatomError } from '../core'
import type { Rec } from '../utils'

/**
 * Postpones the creation of a rarely used helper atom or action to its first
 * use, because each of them holds about 1 kB of heap.
 *
 * Global extensions must not notice it. If there are any, the helper is created
 * right away. If they are registered later, they do not affect the helper, the
 * same as they do not affect its already created target.
 */
export let lazy = <T extends AtomLike>(create: () => T): (() => T) => {
  let helper = EXTENSIONS.length === 0 ? undefined : create()

  return () => {
    if (helper === undefined) {
      let extensions = EXTENSIONS.splice(0)
      try {
        helper = create()
      } finally {
        EXTENSIONS.push(...extensions)
      }
    }
    return helper
  }
}

let setters: Rec<(value: unknown) => void> = {}

/** Assigns {@link lazy} helpers to the target without creating them. */
export let withLazy =
  <Helpers extends Rec<AtomLike>>(helpers: {
    [K in keyof Helpers]: () => Helpers[K]
  }) =>
  (target: AtomLike): Helpers => {
    for (let key in helpers) {
      if (key in target) {
        throw new ReatomError(
          `extension can not override existing methods: ${key}`,
        )
      }

      Object.defineProperty(target, key, {
        configurable: true,
        enumerable: true,
        get: helpers[key],
        // The helper stays assignable, as a regular property. The setter does
        // not depend on the target, so all targets share it.
        set: (setters[key] ??= function (this: AtomLike, value) {
          Object.defineProperty(this, key, {
            value,
            configurable: true,
            enumerable: true,
            writable: true,
          })
        }),
      })
    }

    return target as AtomLike & Helpers
  }
