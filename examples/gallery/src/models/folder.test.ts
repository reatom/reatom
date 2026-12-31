import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { folderKey } from './folder'

const saved = vi.hoisted(() => new Map<string, unknown>())
vi.mock('idb-keyval', () => ({
  get: async (key: string) => saved.get(key),
  set: async (key: string, value: unknown) => void saved.set(key, value),
}))
beforeEach(() => {
  saved.clear()
  // One request at a time, as in the browser.
  let last: Promise<unknown> = Promise.resolve()
  vi.stubGlobal('navigator', {
    locks: {
      request: (_name: string, run: () => Promise<unknown>) =>
        (last = last.then(run)),
    },
  })
})
afterEach(() => vi.unstubAllGlobals())

const folder = (name: string, disk: string) =>
  ({
    name,
    disk,
    isSameEntry: async (other: { disk: string }) => other.disk === disk,
  }) as unknown as FileSystemDirectoryHandle

test('folders with one name keep separate keys, also after a new pick', async () => {
  expect(await folderKey(folder('Photos', '/a'))).toBe('Photos')
  expect(await folderKey(folder('Photos', '/b'))).toBe('Photos//2')
  expect(await folderKey(folder('Trips', '/c'))).toBe('Trips')
  expect(await folderKey(folder('Photos', '/b'))).toBe('Photos//2')
  expect(await folderKey(folder('Photos', '/a'))).toBe('Photos')
})

test('two folders that open at the same moment get different keys', async () => {
  const keys = await Promise.all([
    folderKey(folder('Photos', '/a')),
    folderKey(folder('Photos', '/b')),
  ])
  expect(keys).toEqual(['Photos', 'Photos//2'])
})
