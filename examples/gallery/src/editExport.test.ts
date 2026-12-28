import { action, clearStack, context, withAbort, wrap } from '@reatom/core'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { exportEditedImage } from './editExport'
import { type Edits, noEdits } from './image-engine/edits'
import type { GalleryImageModel } from './models/contracts'
import { ignoreExifOrientation } from './models/preferences'

const worker = vi.hoisted(() => ({ started: vi.fn(), terminate: vi.fn() }))
vi.mock('./image-engine/editExport.worker?worker', () => ({
  default: class {
    postMessage = worker.started
    terminate = worker.terminate
  },
}))

beforeEach(() => clearStack())
afterEach(() => vi.resetAllMocks())

const photo = (edits: Edits) =>
  ({
    edits: () => edits,
    media: {
      file: () => Promise.resolve(new Blob()),
      details: () => ({
        meta: () => Promise.resolve({ width: 10, height: 10, format: 'jpeg' }),
      }),
      ignoreOrientation: ignoreExifOrientation,
    },
  }) as unknown as GalleryImageModel

test('a cancelled export stops its worker at once', () =>
  context.start(async () => {
    const image = photo({ ...noEdits, exposure: 50 })
    const save = action(
      () => wrap(exportEditedImage(image)),
      'test.save',
    ).extend(withAbort())

    const saving = save().catch(() => {})
    await wrap(vi.waitFor(() => expect(worker.started).toHaveBeenCalled()))
    expect(worker.terminate).not.toHaveBeenCalled()
    save.abort()
    await saving
    expect(worker.terminate).toHaveBeenCalledOnce()
  }))

test('an export keeps the orientation setting that it started with', () =>
  context.start(async () => {
    const image = photo({ ...noEdits, exposure: 50 })
    const save = action(
      () => wrap(exportEditedImage(image)),
      'test.save',
    ).extend(withAbort())
    const saving = save().catch(() => {})
    ignoreExifOrientation.setTrue()
    await wrap(vi.waitFor(() => expect(worker.started).toHaveBeenCalled()))
    expect(worker.started.mock.lastCall![0].ignoreExifOrientation).toBe(false)
    save.abort()
    await saving
  }))
