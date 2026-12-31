/** The stockroom. The browser and the server both run this file. */
import { action, atom } from '@reatom/core'
import { recorded, Refusal, share, uid } from '@reatom/sync'

export interface Item {
  id: string
  name: string
  count: number
  /** The date on the device of the person who added it. */
  added: string
}

/** Where this device is. The server has another value, so actions record it. */
export const zone = atom('UTC', 'zone')

export const items = atom<Item[]>(
  [
    { id: 'tea', name: 'Tea', count: 5, added: '2026-12-01' },
    { id: 'lamp', name: 'Last lamp', count: 1, added: '2026-12-01' },
  ],
  'items',
)

const find = (id: string) => {
  const item = items().find((item) => item.id === id)
  if (!item) throw new Refusal('Somebody removed this item')
  return item
}
const change = (id: string, patch: Partial<Item>) =>
  items.set((list) =>
    list.map((item) => (item.id === id ? { ...item, ...patch } : item)),
  )
// Arguments come from a browser, so the server cannot trust their types.
const text = (value: unknown) => {
  if (typeof value !== 'string' || !value.trim() || value.length > 40) {
    throw new Refusal('A name has 1 to 40 characters')
  }
  return value.trim()
}
const amount = (value: unknown) => {
  if (!Number.isSafeInteger(value) || (value as number) < 1) {
    throw new Refusal('Use a whole number above zero')
  }
  return value as number
}
const day = (value: unknown) => {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value)) {
    throw new Refusal('That is not a date')
  }
  return value
}

export const addItem = action((name: string, count: number) => {
  const added = recorded('today', () =>
    new Date().toLocaleDateString('sv', { timeZone: zone() }),
  )
  const id = uid('item')
  items.set((list) => [
    ...list,
    { id, name: text(name), count: amount(count), added: day(added) },
  ])
  return id
}, 'addItem')

export const putItem = action((id: string, count: number) => {
  change(id, { count: amount(find(id).count + amount(count)) })
}, 'putItem')

export const takeItem = action((id: string, count: number) => {
  const { name, count: left } = find(id)
  if (left < amount(count)) throw new Refusal(`No more "${name}" left`)
  change(id, { count: left - count })
}, 'takeItem')

export const renameItem = action((id: string, name: string) => {
  find(id)
  change(id, { name: text(name) })
}, 'renameItem')

/** Removes an item only while its count is the one the person saw. */
export const removeItem = action((id: string) => {
  const { name, count } = find(id)
  if (recorded(`seen ${id}`, () => count) !== count) {
    throw new Refusal(`"${name}" changed, so it stays`)
  }
  items.set((list) => list.filter((item) => item.id !== id))
}, 'removeItem')

export const stock = share(
  {
    atoms: { items },
    actions: { addItem, putItem, takeItem, renameItem, removeItem },
    check: import.meta.env?.DEV,
  },
  'stock',
)
