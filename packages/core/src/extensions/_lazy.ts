import type { AtomLike } from '../core'
import { EXTENSIONS, ReatomError } from '../core'
import type { Rec } from '../utils'

/**
 * Postpones the creation of a rarely used helper atom or action to its first
 * use, because each of them holds about 1 kB of heap.
 *
 * Global extensions must not notice it. If there are any, the helper is created
 * right away. If they are registered later, they are hidden from the helper,
 * because they do not affect the atoms that already exist.
 *
 * `create` must only create the atom. It must not run user code, which could
 * read the hidden extensions. So read `target.name` before, not inside of it.
 */
export let lazy = <T extends AtomLike>(create: () => T): (() => T) => {
  let helper = EXTENSIONS.length === 0 ? undefined : create()

  return () => {
    if (helper === undefined) {
      // A locked registry can not be restored, so leave it as it is
      let hidden =
        EXTENSIONS.length !== 0 && Object.isExtensible(EXTENSIONS)
          ? EXTENSIONS.splice(0)
          : undefined
      try {
        helper = create()
      } finally {
        if (hidden) EXTENSIONS.push(...hidden)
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
    // The helpers already exist, let `extend` assign them as usual
    if (EXTENSIONS.length !== 0) {
      let result = {} as Helpers
      for (let key in helpers) result[key] = helpers[key]()
      return result
    }

    for (let key in helpers) {
      // The same rule as in `extend`
      if (key in target) {
        if ((target as AtomLike & Rec)[key] === helpers[key]()) continue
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
