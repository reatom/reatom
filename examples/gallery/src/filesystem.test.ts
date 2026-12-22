import { action, clearStack, context, withAbort, wrap } from '@reatom/core'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { createMockDirHandle } from './__fixtures__/fixtureLoader'
import { createMockImage } from './__fixtures__/mockData'
import { scanDirectoryRecursive } from './filesystem'
import type { FolderNode } from './types'

beforeEach(() => clearStack())
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('fast enumeration starts a preview immediately and bounds later render batches', () => {
  const frames: FrameRequestCallback[] = []
  const batches: FolderNode[] = []
  let visited = 0
  vi.spyOn(performance, 'now').mockReturnValue(0)
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.push(callback)
    return frames.length
  })
  const root = Object.assign(createMockDirHandle('Root'), {
    values: async function* () {
      for (let index = 0; index < 65; index++) {
        visited++
        yield createMockImage({ name: `image-${index}.jpg` }).fileHandle
      }
      yield Object.assign(createMockDirHandle('Child'), {
        values: async function* () {
          yield createMockImage({ name: 'child.jpg' }).fileHandle
        },
      })
    },
  })
  const scan = action(
    () =>
      scanDirectoryRecursive(root, {
        onBatch: ({ tree }) => batches.push(tree),
      }),
    'test.scan',
  ).extend(withAbort())

  return context.start(async () => {
    const result = scan()
    await wrap(vi.waitFor(() => expect(frames).toHaveLength(1)))
    expect(visited).toBe(1)
    expect(batches.map((tree) => tree.imageCount)).toEqual([1])

    // The first rendering opportunity must not resume enumeration.
    frames.shift()!(0)
    await wrap(vi.waitFor(() => expect(frames).toHaveLength(1)))
    expect(visited).toBe(1)
    frames.shift()!(0)
    await wrap(vi.waitFor(() => expect(batches).toHaveLength(2)))
    expect(visited).toBe(65)
    expect(batches.map((tree) => tree.imageCount)).toEqual([1, 65])
    expect(batches[0]!.images).toHaveLength(1)

    frames.shift()!(0)
    await wrap(vi.waitFor(() => expect(frames).toHaveLength(1)))
    expect(visited).toBe(65)
    frames.shift()!(0)
    const { tree } = await wrap(result)
    expect(tree.imageCount).toBe(66)
    // The child's first image should not invalidate the parent's sorted files.
    expect(tree.images).toBe(batches[1]!.images)
    expect(batches[1]!.children).toHaveLength(0)
  })
})

test('folders scan in natural name order at every level', () => {
  const frames: FrameRequestCallback[] = []
  vi.spyOn(performance, 'now').mockReturnValue(0)
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
    frames.push(callback),
  )
  const directory = (name: string, children: FileSystemHandle[] = []) =>
    Object.assign(createMockDirHandle(name), {
      values: async function* () {
        yield* children
        yield createMockImage({ name: `${name}.jpg` }).fileHandle
      },
    })
  const root = directory('Root', [
    directory('zinc'),
    directory('Album 10'),
    directory('Album 2', [directory('b'), directory('A')]),
  ])
  const scan = action(() => scanDirectoryRecursive(root), 'test.scan').extend(
    withAbort(),
  )
  const names = (folder: FolderNode): string[] => [
    ...folder.images.map((image) => image.name),
    ...folder.children.flatMap(names),
  ]

  return context.start(async () => {
    const result = scan()
    // The first image publishes the only batch, which waits for two frames.
    for (let frame = 0; frame < 2; frame++) {
      await wrap(vi.waitFor(() => expect(frames).toHaveLength(1)))
      frames.shift()!(0)
    }
    const { tree } = await wrap(result)
    expect(names(tree)).toEqual([
      'Root.jpg',
      'Album 2.jpg',
      'A.jpg',
      'b.jpg',
      'Album 10.jpg',
      'zinc.jpg',
    ])
  })
})
