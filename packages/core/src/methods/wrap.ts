import type { Frame } from '../core'
import { STACK, top } from '../core'
import { type Fn, isAbort, isPromise, noop, throwAbort } from '../utils'
import { type AbortSubscription, abortVar } from './abortVar'

let nativePromise: PromiseConstructor = Object.getPrototypeOf(
  (async () => {})(),
).constructor

/**
 * Preserves Reatom's reactive context across async boundaries or function
 * calls.
 *
 * This is a CRITICAL function in Reatom that ensures proper context tracking
 * across asynchronous operations like Promises, setTimeout, event handlers, and
 * more. Without proper wrapping, atoms would lose their context after async
 * operations, leading to "Missed context" errors when attempting to update
 * state.
 *
 * Wrap handles two scenarios:
 *
 * 1. Function wrapping: Returns a new function that preserves context when called
 * 2. Promise wrapping: Returns a new promise that preserves context through its
 *    chain
 *
 * @example
 *   // Wrapping a function (e.g., an event handler)
 *   button.addEventListener(
 *     'click',
 *     wrap(() => {
 *       counter((prev) => prev + 1) // Works, context preserved
 *     }),
 *   )
 *
 *   // Wrapping async operations
 *   action(async () => {
 *     const response = await wrap(fetch('/api/data'))
 *     const data = await wrap(response.json())
 *     results(data) // Works, context preserved
 *   })
 *
 * @template Params - The parameter types when wrapping a function
 * @template Payload - The return type when wrapping a function
 * @template T - The promise type when wrapping a promise
 * @param target - The function or promise to wrap with context preservation
 * @param frame - The frame to use (defaults to the current top frame)
 * @returns A wrapped function or promise that preserves reactive context
 * @see {@link https://github.com/tc39/proposal-async-context?tab=readme-ov-file#asynccontextsnapshotwrap}
 */
export let wrap: {
  <Params extends any[], Payload>(
    target: (...params: Params) => Payload,
    frame?: Frame,
  ): (...params: Params) => Payload

  <T>(target: T, frame?: Frame): Promise<Awaited<T>>
} = <T>(
  target: T,
  frame = top(),
): T extends Fn ? ReturnType<T> : Promise<Awaited<T>> => {
  // `context.reset()` swaps the root only on the context frame (`root.frame`):
  // a frame created before the reset, like an action call, keeps the old one.
  let { root } = frame

  if (typeof target === 'function') {
    abortVar.throwIfAborted(frame)

    return function wrap(...params: any) {
      return frame.run(() => {
        if (root !== root.frame.root) throwAbort('context reset')
        abortVar.throwIfAborted(frame)
        // @ts-expect-error
        return target(...params)
      })
    } as any
  }

  if (!isPromise(target)) target = nativePromise.resolve(target) as T

  let abortSubscription: undefined | AbortSubscription
  let promise: undefined | Promise<Awaited<T>>

  let scheduleNative = async (task: Fn) => {
    await nativePromise.resolve()
    task()
  }

  let seal = (cb: Fn) => {
    // prevent unhandled error for abort
    if (abortSubscription) {
      if (abortSubscription.controller.signal.aborted) promise?.catch(noop)
      abortSubscription.unsubscribe()
    }

    scheduleNative(() => void STACK.push(frame))
    cb()
    scheduleNative(() => void STACK.pop())
  }

  let aborted = false
  promise = new nativePromise(async (resolve, reject) => {
    try {
      abortSubscription = abortVar.subscribe((error) => {
        if (promise) {
          seal(() => reject(error))
          seal = noop
        }
      })

      let value = await target

      if (root !== root.frame.root) throwAbort('context reset')

      seal(() => resolve(value))
    } catch (error) {
      if (isAbort(error)) {
        aborted = true

        promise?.catch(noop)
      }
      seal(() => reject(error))
    }
  })
  if (aborted) promise.catch(noop)

  return promise as any
}

// const { then } = Promise.prototype
// Object.defineProperty(Promise.prototype, 'then', {
//   get() {
//     if (WRAP_CALL) {
//       WRAP_CALL = false
//       return then.bind(this)
//     }
//     const frame = top()
//     const self = this
//     return function (resolve: Fn, reject: Fn) {
//       return then.call(self, wrap(resolve, frame), wrap(reject, frame))
//     }
//   },
// })
