import { atom, wrap } from '@reatom/core'
import type { ServerRecord } from '@reatom/sync'

import type { Item } from './model.ts'

const record = atom<ServerRecord | null>(null, 'record')

/** Each frame is a page of its own, so closing it is like closing a tab. */
const second = atom(false, 'second')

const load = async () => {
  const response = await wrap(fetch('/sync/record'))
  record.set(await wrap(response.json()))
}

const Server = () => {
  const list = () =>
    record() ? (JSON.parse(record()!.state).items as Item[]) : undefined
  return (
    <section
      class="server"
      ref={() => {
        const live = new EventSource('/sync/live')
        live.onmessage = wrap(() => void load())
        return () => live.close()
      }}
    >
      <h2>The server, revision {() => record()?.revision ?? 0}</h2>
      <p class="line">
        {() =>
          list()
            ?.map(({ name, count, added }) => `${name}: ${count} (${added})`)
            .join('  ·  ') ?? 'Nobody changed anything yet'
        }
      </p>
    </section>
  )
}

export const Overview = ({ clients }: { clients: string[] }) => (
  <main class="overview">
    <h1>Stockroom</h1>
    <p>
      Two people, two time zones, one shelf. Every button calls one Reatom
      action. It runs here at once, and the server runs the same action again
      and decides.
    </p>
    <div class="clients">
      {clients.map((client) => (
        <iframe title={client} src={`/?client=${client}`} />
      ))}
      {() => second() && <iframe title="ann, tab 2" src="/?client=ann" />}
    </div>
    <Server />
    <ol>
      <li>
        <b>Refused.</b> Turn both offline. Each takes the last lamp. Turn them
        on again: the second one gets it back with a reason.
      </li>
      <li>
        <b>Same thing.</b> Offline, both add tea. All of it counts. Rename the
        tea on both sides: the later name wins.
      </li>
      <li>
        <b>New id and today.</b> Add an item. Its date is the date where that
        person is, on every screen.
      </li>
      <li>
        <b>What the person saw.</b> One removes the tea offline, the other takes
        one. The tea stays.
      </li>
      <li>
        <b>A rule of the server.</b> Add items until the shelf is full.
      </li>
      <li>
        <b>Restart.</b> Reload the page while somebody is offline: the waiting
        changes are still there.
      </li>
      <li>
        <b>Two tabs.</b>{' '}
        <button on:click={() => second.set((open) => !open)}>
          {() => (second() ? 'Close' : 'Open')} a second tab of Ann
        </button>{' '}
        Turn both her tabs offline, change something in each, and close the
        second one. Her first tab sends both changes when it is online again.
      </li>
    </ol>
  </main>
)
