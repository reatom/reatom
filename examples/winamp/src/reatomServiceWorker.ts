import { action, atom, onEvent, withAbort, withAsync, wrap } from '@reatom/core'

export function reatomServiceWorker(
  scriptURL: string | URL,
  options?: RegistrationOptions,
) {
  const name = `serviceWorker#${scriptURL}`
  const active = atom<ServiceWorker | null>(null, `${name}.active`)
  const waiting = atom<ServiceWorker | null>(null, `${name}.waiting`)

  const register = action(async () => {
    const registration = await wrap(
      navigator.serviceWorker.register(scriptURL, options),
    )

    // Registration can resolve before the first install has finished.
    while (registration.active?.state !== 'activated') {
      const worker =
        registration.active ?? registration.waiting ?? registration.installing
      if (!worker || worker.state === 'redundant')
        throw new Error(`Failed to install ${scriptURL}`)
      await wrap(onEvent(worker, 'statechange'))
    }

    function sync() {
      active.set(registration.active)
      waiting.set(registration.waiting)
    }

    let stopWatching: (() => void) | undefined
    function watchUpdate() {
      stopWatching?.()
      const next = registration.installing ?? registration.waiting
      if (next) stopWatching = onEvent(next, 'statechange', sync)
      sync()
    }

    onEvent(registration, 'updatefound', watchUpdate)
    watchUpdate()
    return registration
  }, `${name}.register`).extend(withAsync(), withAbort())

  return { register, active, waiting }
}
