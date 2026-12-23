/** The browser's side: transport, live news, what is kept on the device. */
import { action, atom, computed, withCallHook, wrap } from '@reatom/core'
import { connectTab, type Transport } from '@reatom/sync'

import { stock } from './model.ts'

export const online = atom(true, 'online')
export const refusals = atom<{ id: string; reason: string }[]>([], 'refusals')

stock.refused.extend(
  withCallHook(({ id, name, cause, reason }) => {
    const text = {
      rule: reason,
      error: `${name} failed on the server`,
      unknown: 'This page and the server do not match. Reload it.',
      unsure: `${name} may be saved or not. Please look.`,
    }[cause]
    refusals.set((list) => [...list, { id, reason: text }])
  }),
)
stock.drifted.extend(
  withCallHook((names) => console.warn('The server disagrees about', names)),
)

/** Changes this device made and the server did not confirm. */
export const waiting = computed(() => stock.journal().pending.length, 'waiting')
export const revision = computed(() => stock.journal().revision, 'revision')

const post: Transport = async (request) => {
  const response = await fetch('/sync', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(request),
    // The next exchange waits for this one.
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) throw new Error(`The server answered ${response.status}`)
  return response.json()
}

export const start = action(async (name: string) => {
  // Each tab keeps a journal of its own under this person's name.
  const sync = await wrap(
    connectTab(
      stock,
      (request) =>
        online() ? post(request) : Promise.reject(new Error('Offline')),
      `stockroom:${name}`,
    ),
  )

  let live: EventSource | undefined
  const listen = wrap((isOnline: boolean) => {
    live?.close()
    if (!isOnline) return
    live = new EventSource('/sync/live')
    let first = true
    live.onopen = () => (first = true)
    live.onmessage = wrap(({ data }) => {
      // After a connection always ask: the server may have started again, and
      // its new state can have the same revision.
      if (first || Number(data) !== revision()) sync().catch(() => {})
      first = false
    })
  })
  online.subscribe(listen)
  return sync
}, 'start')
