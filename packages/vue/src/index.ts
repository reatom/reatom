import type { Atom, Computed, Frame } from '@reatom/core'
import {
  assert,
  computed,
  isAtom,
  ReatomError,
  STACK,
  wrap,
} from '@reatom/core'
import type { App, Ref } from 'vue'
import {
  customRef,
  hasInjectionContext,
  inject,
  onScopeDispose,
  ssrContextKey,
} from 'vue'

const ReatomContextKey = 'ReatomContextKey'

export const createReatomVue = (frame: Frame) => (app: App) => {
  app.provide(ReatomContextKey, frame)
}

export const useFrame = () => {
  const frame = inject<Frame>(ReatomContextKey) ?? STACK[0]

  assert(
    frame,
    'the root is not set, you probably forgot to specify the  provider',
    ReatomError,
  )

  return frame!
}

export const useAction = <Params extends any[], Payload>(
  fn: (...params: Params) => Payload,
  // name?: string,
): ((...params: Params) => Payload) => {
  const frame = useFrame()

  return wrap(fn, frame)
}

// Define overloads first for clarity
export function reatomRef<T>(target: Atom<T>): Ref<T>
export function reatomRef<T>(target: Computed<T> | (() => T)): Readonly<Ref<T>>
// Implementation using customRef for better control and Vue integration
export function reatomRef<T>(
  target: Atom<T> | Computed<T> | (() => T),
): Ref<T> | Readonly<Ref<T>> {
  if (!isAtom(target)) {
    target = computed(target)
  }
  // TODO fix type inference
  if (!isAtom(target)) throw 42

  // The context of the app, see `createReatomVue`.
  const canInject = hasInjectionContext()
  const frame = canInject ? inject<Frame | null>(ReatomContextKey, null) : null

  // Vue renders and calls handlers later, outside of the context of the app.
  const run = <I extends any[], O>(fn: (...params: I) => O, ...params: I): O =>
    frame && STACK[STACK.length - 1]?.root !== frame.root
      ? frame.run(fn, ...params)
      : fn(...params)

  let trigger: () => void

  const ref = customRef<T>((track, _trigger) => {
    trigger = _trigger

    return {
      get() {
        track()
        return run(target)
      },
      set(next) {
        // @ts-expect-error
        run(target.set, next)
        _trigger()
      },
    }
  })

  // Vue does not unmount components after a server render.
  if (canInject && inject(ssrContextKey, null)) return ref

  const unsubscribe = run(() => target.subscribe(() => trigger()))

  onScopeDispose(unsubscribe)

  return ref
}
