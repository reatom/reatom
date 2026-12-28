import { action, clearStack, context, withAbort, wrap } from '@reatom/core'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { exportEditedImage } from './editExport'
import { noEdits } from './image-engine/edits'
import type { GalleryImageModel } from './models/contracts'

const worker = vi.hoisted(() => ({ started: vi.fn(), terminate: vi.fn() }))
vi.mock('./image-engine/editExport.worker?worker', () => ({
  default: class {
    postMessage = worker.started
    terminate = worker.terminate
  },
}))

beforeEach(() => clearStack())
afterEach(() => vi.resetAllMocks())

test('a cancelled export stops its worker at once', () =>
  context.start(async () => {
    const image = {
      media: {
        file: () => Promise.resolve(new Blob()),
        meta: () => Promise.resolve(null),
      },
    } as unknown as GalleryImageModel
    const save = action(
      () => wrap(exportEditedImage(image, { ...noEdits, exposure: 50 })),
      'test.save',
    ).extend(withAbort())

    const saving = save().catch(() => {})
    await wrap(vi.waitFor(() => expect(worker.started).toHaveBeenCalled()))
    expect(worker.terminate).not.toHaveBeenCalled()
    save.abort()
    await saving
    expect(worker.terminate).toHaveBeenCalledOnce()
  }))
