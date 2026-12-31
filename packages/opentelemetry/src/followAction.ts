import { bind } from '@reatom/core'

import { copyOwnPromiseProperties } from './copyOwnPromiseProperties.ts'
import { observe } from './observation.ts'

export type ActionObserver = {
  complete?: (value: unknown, error: boolean) => void
}

// Promise reactions cannot be removed. Keep only a detachable callback in
// their scope so unfinished application promises don't retain disposed tracers.
export const followAction = (
  result: Promise<unknown>,
  observer: ActionObserver,
): Promise<unknown> | undefined => {
  let resolve!: (value: unknown) => void
  let reject!: (error: unknown) => void
  const followed = new Promise((yes, no) => {
    resolve = yes
    reject = no
  })
  const attached = observe(() => {
    if (observer.complete) observer.complete = bind(observer.complete)
    const chained = result.then(
      (value) => {
        try {
          observer.complete?.(value, false)
        } finally {
          resolve(value)
        }
      },
      (error) => {
        try {
          observer.complete?.(error, true)
        } finally {
          reject(error)
        }
      },
    )
    chained.catch(() => {})
    return true
  })
  if (!attached) {
    // A hostile .then can register handlers and then throw.
    observer.complete = undefined
    followed.catch(() => {})
    return
  }
  observe(() => copyOwnPromiseProperties(result, followed))
  return followed
}
