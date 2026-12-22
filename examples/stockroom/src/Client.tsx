import { action, atom, computed, peek, withMemo } from '@reatom/core'
import { Refusal } from '@reatom/sync'

import { online, refusals, revision, type start, waiting } from './client.ts'
import {
  addItem,
  items,
  putItem,
  removeItem,
  renameItem,
  stock,
  takeItem,
} from './model.ts'

/** Runs an edit. This device refuses some at once, before anything is sent. */
const attempt = action((edit: () => void) => {
  try {
    edit()
  } catch (error) {
    if (!(error instanceof Refusal)) throw error
    const { message } = error
    refusals.set((list) =>
      [...list, { id: crypto.randomUUID(), reason: message }].slice(-3),
    )
  }
}, 'attempt')

// Rows stay in place while their item changes, so a field keeps its focus.
const ids = computed(() => items().map(({ id }) => id), 'ids').extend(
  withMemo(),
)

const Row = ({ id }: { id: string }) => {
  const item = computed(() => items().find((item) => item.id === id))
  const name = () => item()?.name ?? ''
  return (
    <li>
      <input
        class="name"
        aria-label="Name"
        prop:value={name}
        on:change={(event) => {
          const input = event.currentTarget as HTMLInputElement
          attempt(() => renameItem(id, input.value))
          input.value = peek(items).find((item) => item.id === id)?.name ?? ''
        }}
      />
      <span class="added">{() => item()?.added}</span>
      <button
        aria-label={() => `Take one ${name()}`}
        on:click={() => attempt(() => takeItem(id, 1))}
      >
        −
      </button>
      <output>{() => item()?.count}</output>
      <button
        aria-label={() => `Put one ${name()}`}
        on:click={() => attempt(() => putItem(id, 1))}
      >
        +
      </button>
      <button
        class="quiet"
        aria-label={() => `Remove ${name()}`}
        on:click={() => attempt(() => removeItem(id))}
      >
        ×
      </button>
    </li>
  )
}

export const Client = ({
  name,
  sync,
}: {
  name: string
  sync: ReturnType<typeof start>
}) => {
  const draft = atom('', 'draft')
  const status = () => {
    if (!online()) return `Offline, ${waiting()} waiting`
    if (sync.error()) return `No connection, ${waiting()} waiting`
    return waiting()
      ? `Sending ${waiting()}`
      : `Up to date, revision ${revision()}`
  }
  return (
    <main class="client">
      <header>
        <h1>{name}</h1>
        <label>
          <input type="checkbox" role="switch" model:checked={online} />
          Online
        </label>
      </header>
      <p class="status" role="status" data-waiting={() => waiting() > 0}>
        {status}{' '}
        {() =>
          online() &&
          sync.error() && (
            <button on:click={() => sync().catch(() => {})}>Try again</button>
          )
        }
      </p>
      <ul class="items">{() => ids().map((id) => <Row id={id} />)}</ul>
      <form
        on:submit={(event) => {
          event.preventDefault()
          attempt(() => {
            addItem(draft(), 1)
            draft.set('')
          })
        }}
      >
        <input
          aria-label="New item"
          placeholder="New item"
          model:value={draft}
        />
        <button>Add</button>
      </form>
      <ul class="refusals" aria-live="polite">
        {() =>
          refusals().map(({ id, reason }) => (
            <li>
              {reason}
              <button
                class="quiet"
                aria-label="Dismiss"
                on:click={() =>
                  refusals.set((list) => list.filter((it) => it.id !== id))
                }
              >
                ×
              </button>
            </li>
          ))
        }
      </ul>
      {() =>
        sync.error()?.name === 'ForkError' && (
          <p class="fork">
            The server lost track of this device.{' '}
            <button
              on:click={() => {
                stock.discard()
                sync().catch(() => {})
              }}
            >
              Drop {waiting()} unsent changes
            </button>
          </p>
        )
      }
    </main>
  )
}
