import type { AtomLike } from '../core'
import { createAtom, EXTENSIONS, ReatomError } from '../core'
import type { Fn, Rec } from '../utils'

/** The setup of `createAtom` with the name of the atom */
interface HelperSetup {
  name: string
  initState?: unknown
  computed?: Fn
  /** `false` for actions */
  reactive?: boolean
  /** `false` for computeds */
  writable?: boolean
}

let create = <T extends AtomLike>(
  getSetup: () => HelperSetup,
  skipExtensions: boolean,
) => {
  let setup = { ...getSetup(), skipExtensions }
  return createAtom(setup, setup.name) as AtomLike as T
}

/**
 * Postpones the creation of a rarely used helper atom or action to its first
 * use, because each of them holds about 1 kB of heap.
 *
 * Global extensions must not notice it. If there are any, the helper is created
 * right away. If they are registered later, the helper skips them, because they
 * do not affect the atoms that already exist.
 */
export let lazy = <T extends AtomLike>(
  getSetup: () => HelperSetup,
): (() => T) => {
  let helper = EXTENSIONS.length === 0 ? undefined : create<T>(getSetup, false)

  return () => {
    if (helper === undefined) {
      let created = create<T>(getSetup, true)
      // The name can run user code, which could already use this helper
      helper ??= created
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
