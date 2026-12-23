import type { GenericExt } from '../core'
import { atom, withMiddleware } from '../core'
import { noop, sleep } from '../utils'

/** The document, or an element in browsers with element-scoped transitions. */
export interface CssTransitionTarget {
  startViewTransition?: (update: () => Promise<unknown>) => ViewTransition
}

/**
 * Runs a native View Transition for every promise that an atom or an action
 * produces. The browser keeps the old view on the screen until the gate opens,
 * then it animates to the new view. The promise itself does not change.
 *
 * The browser takes the old view in the next frame, so the source should change
 * the view later than that, for example after a request.
 *
 * @example
 *   const openPhoto = action(async (id: string) => {
 *     const photo = await wrap(loadPhoto(id))
 *     openedPhoto.set(photo)
 *   }, 'openPhoto').extend(withCssTransition())
 *
 * @param delay - When the gate opens, in milliseconds from the source call. By
 *   default it opens when the promise settles. This is not the duration of the
 *   animation, use CSS or `cssTransition` for it.
 * @param target - What to animate, `document` by default. Without
 *   `startViewTransition` support the source just runs.
 * @see {@link cssTransition} For the styles of the animation
 */
export let withCssTransition =
  (delay?: number, target?: Element | CssTransitionTarget): GenericExt =>
  (source) => {
    let seen = atom(
      () => new WeakSet<Promise<unknown>>(),
      `${source.name}._cssTransitions`,
    )

    let animate = async (promise: Promise<unknown>, start: number) => {
      let host = (target ?? globalThis.document) as
        undefined | CssTransitionTarget
      let transition = host?.startViewTransition?.(() =>
        delay === undefined
          ? promise.then(noop, noop)
          : sleep(start + delay - performance.now()),
      )
      await Promise.all([
        transition?.ready,
        transition?.updateCallbackDone,
        transition?.finished,
      ])
    }

    return source.extend(
      // The outermost place sees the final promise, e.g. the one of `withAbort`.
      withMiddleware(
        () =>
          function withCssTransition(next, ...params) {
            let start = performance.now()
            let state = next(...params)
            let promise = source.__reatom.reactive
              ? state
              : (state as any[]).at(-1)?.payload

            // `withAsync` reads the source during its computation, before `withAbort`
            // replaces the promise, so skip that read
            if (
              promise instanceof Promise &&
              !source.__reatom.processing &&
              !seen().has(promise)
            ) {
              seen().add(promise)
              // a skipped or failed animation must not affect the source
              animate(promise, start).catch(noop)
            }

            return state
          },
        'read',
      ),
    )
  }
