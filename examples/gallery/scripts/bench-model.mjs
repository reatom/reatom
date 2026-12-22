// Run in a fresh Node process. Exclude input records, file IO, decoding and DOM.
import assert from 'node:assert/strict'
import { log } from 'node:console'
import { registerHooks } from 'node:module'
import { cpuUsage, memoryUsage } from 'node:process'
import { setImmediate } from 'node:timers/promises'

import { context } from '@reatom/core'

// Node has no Vite worker loader. Fail if this benchmark ever starts a worker.
registerHooks({
  resolve(specifier, context, next) {
    if (!specifier.endsWith('?worker')) return next(specifier, context)
    return {
      url: 'data:text/javascript,export default class { constructor() { throw Error("Unexpected decode") } }',
      shortCircuit: true,
    }
  },
})
const { currentImages, selectedCount, selectImage, visibleImages } =
  await import('../src/models/collection.ts')
const { activeGalleryScope, galleryView, reatomGalleryFolderScope } =
  await import('../src/models/galleryScope.ts')
const { searchQuery } = await import('../src/models/filters.ts')

async function heapMiB() {
  await setImmediate()
  globalThis.gc()
  globalThis.gc()
  return memoryUsage().heapUsed / 1024 ** 2
}

function cpuMs(run) {
  const start = cpuUsage()
  run()
  const { user, system } = cpuUsage(start)
  return (user + system) / 1000
}

async function measure(count) {
  const images = Array.from({ length: count }, (_, i) => {
    const number = String((i * 331) % count).padStart(5, '0')
    const name = `Photo_${number}.${i % 3 ? 'jpg' : 'png'}`
    return {
      name,
      id: name,
      relativePath: name,
      path: '',
      fileHandle: {},
      fileInfo: { name, size: i, type: 'image/jpeg', lastModified: i },
    }
  })
  const frame = context.start()
  const scope = frame.run(() => {
    const scope = reatomGalleryFolderScope('bench', true, Symbol())
    activeGalleryScope.set(scope)
    galleryView().previewRange.set({ start: 0, end: 0 })
    return scope
  })
  const base = await heapMiB()
  const buildMs = cpuMs(() =>
    frame.run(() => {
      scope.source.set({
        images,
        imageCount: count,
        children: [],
        name: 'folder',
        path: '',
        handle: {},
      })
      assert.equal(currentImages().length, count)
    }),
  )
  const coldMiB = (await heapMiB()) - base
  const stop = frame.run(() => [
    visibleImages.subscribe(),
    selectedCount.subscribe(),
  ])
  const connectedMiB = (await heapMiB()) - base
  const queries = [
    'ph',
    'pho',
    'photo_0',
    'photo_01',
    '01',
    '012',
    'no-match',
    '',
  ]
  const counts = new Map(
    queries.map((q) => [
      q,
      images.filter((image) => image.name.toLowerCase().includes(q)).length,
    ]),
  )
  const searchMs = cpuMs(() => {
    for (let i = 0; i < 5; i++) {
      for (const query of queries) {
        frame.run(() => {
          searchQuery.set(query)
          assert.equal(visibleImages().length, counts.get(query))
          assert.equal(selectedCount(), 0)
        })
      }
    }
  })
  await heapMiB()
  const selectMs = cpuMs(() => {
    for (let i = 0; i < 100; i++) {
      frame.run(() => {
        selectImage(currentImages()[i])
        assert.equal(selectedCount(), i + 1)
      })
    }
  })
  const beforePreviews = await heapMiB()
  frame.run(() => {
    for (const image of currentImages().slice(0, 128))
      void image.media.thumbnail
  })
  const previewMiB = (await heapMiB()) - beforePreviews
  frame.run(() => {
    for (const unsubscribe of stop) unsubscribe()
    activeGalleryScope.set(null)
    scope.dispose()
  })
  return {
    count,
    buildMs,
    coldMiB,
    connectedMiB,
    searchMs,
    selectMs,
    previewMiB,
  }
}

await measure(500) // Warm up module initialization and the JIT.
log(
  JSON.stringify(await measure(8000), (_, value) =>
    typeof value === 'number' ? +value.toFixed(2) : value,
  ),
)
