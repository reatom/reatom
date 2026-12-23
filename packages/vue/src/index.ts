import type { Atom, Computed, Frame } from '@reatom/core'
import {
  assert,
  computed,
  isAtom,
  ReatomError,
  STACK,
  top,
  wrap,
} from '@reatom/core'
import type { App, Ref } from 'vue'
import { customRef, hasInjectionContext, inject, onScopeDispose } from 'vue'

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

  const provided = hasInjectionContext()
    ? inject<Frame | null>(ReatomContextKey, null)
    : null
  const frame = provided ?? top().root.frame

  // Vue renders and calls handlers later, without a context. Without a provider
  // the context of the caller is used, if there is one.
  const run = <I extends any[], O>(fn: (...params: I) => O, ...params: I): O =>
    STACK.length > 0 &&
    (!provided || STACK[STACK.length - 1]!.root === frame.root)
      ? fn(...params)
      : frame.run(fn, ...params)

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

  const unsubscribe = run(() => target.subscribe(() => trigger()))

  onScopeDispose(unsubscribe)

  return ref
}
