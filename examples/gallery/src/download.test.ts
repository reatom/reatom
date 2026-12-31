import { clearStack, context, wrap } from '@reatom/core'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { downloadPreparedGalleryImage, prepareDownload } from './download'
import * as rawDevelop from './image-engine/formats/rawDevelop'
import type { ImageMeta } from './image-engine/types'
import type { GalleryImageModel } from './models/contracts'
import { developRawFullSize } from './models/preferences'

function stubDownloadDom() {
  const anchor = { href: '', download: '', click: vi.fn() }
  vi.stubGlobal('document', {
    createElement: vi.fn(() => anchor),
    body: { appendChild: vi.fn(), removeChild: vi.fn() },
  })
  const createObjectURL = vi
    .spyOn(URL, 'createObjectURL')
    .mockReturnValue('blob:download')
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
  return { anchor, createObjectURL }
}

function fakeImage(options: {
  name: string
  file: Blob
  meta: ImageMeta | null
  developed?: Blob
}) {
  return {
    source: { name: options.name },
    edits: () => null,
    media: {
      file: () => Promise.resolve(options.file),
      details: () => ({ meta: () => Promise.resolve(options.meta) }),
      viewer: () => ({
        rawDevelopedFullSize: () =>
          Promise.resolve(
            options.developed
              ? { blob: options.developed, width: 10, height: 10 }
              : null,
          ),
      }),
    },
  } as unknown as GalleryImageModel
}

beforeEach(() => clearStack())

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test('downloads the original file of a regular image', () =>
  context.start(async () => {
    const { anchor, createObjectURL } = stubDownloadDom()
    const file = new Blob(['jpeg'], { type: 'image/jpeg' })

    await wrap(
      downloadPreparedGalleryImage(
        fakeImage({
          name: 'IMG_0001.jpg',
          file,
          meta: {
            width: 10,
            height: 10,
            format: 'jpeg',
            isProgressive: false,
            hasExifThumbnail: false,
          },
        }),
      ),
    )

    expect(createObjectURL).toHaveBeenCalledWith(file)
    expect(anchor.download).toBe('IMG_0001.jpg')
    expect(anchor.click).toHaveBeenCalledOnce()
  }))

test('downloads a developed RAW as a jpg instead of a mislabeled raw name', () =>
  context.start(async () => {
    developRawFullSize.set(true)
    const { anchor, createObjectURL } = stubDownloadDom()
    const developed = new Blob(['developed'], { type: 'image/jpeg' })

    await wrap(
      downloadPreparedGalleryImage(
        fakeImage({
          name: 'DSC_0001.ARW',
          file: new Blob(['raw']),
          developed,
          meta: {
            width: 10,
            height: 10,
            format: 'arw',
            isProgressive: false,
            hasExifThumbnail: false,
          },
        }),
      ),
    )

    expect(createObjectURL).toHaveBeenCalledWith(developed)
    expect(anchor.download).toBe('DSC_0001.jpg')
  }))

test('film develops RAW separately from the auto-brightened viewer JPEG', () =>
  context.start(async () => {
    developRawFullSize.set(true)
    const file = new Blob(['sensor'])
    const blob = new Blob(['film'], { type: 'image/jpeg' })
    const develop = vi
      .spyOn(rawDevelop, 'developRawToJpegBlob')
      .mockResolvedValue({ blob, width: 10, height: 10 })
    const image = fakeImage({
      name: 'photo.ARW',
      file,
      developed: new Blob(['viewer']),
      meta: {
        format: 'arw',
        width: 10,
        height: 10,
        isProgressive: false,
        hasExifThumbnail: false,
      },
    })
    const filmSignal = new AbortController().signal
    const result = await wrap(prepareDownload(image, { filmSignal }))
    expect(develop).toHaveBeenCalledWith(
      file,
      expect.objectContaining({ film: true, signal: filmSignal }),
    )
    expect(result.blob).toBe(blob)
    expect(result.filename).toBe('photo.jpg')
  }))

test('downloads the active film render with its encoded extension', () =>
  context.start(async () => {
    const { anchor, createObjectURL } = stubDownloadDom()
    const image = fakeImage({
      name: 'one.ARW',
      file: new Blob(['raw']),
      meta: null,
    })
    const film = new Blob(['film'], { type: 'image/jpeg' })
    await wrap(downloadPreparedGalleryImage(image, film))
    expect(anchor.download).toBe('one-film.jpg')
    expect(createObjectURL).toHaveBeenCalledWith(film)
  }))
