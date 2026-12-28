import type { Meta, StoryObj } from '@storybook/html'
import { role, type StoryContext } from 'kahraman'
import { expect } from 'storybook/test'

import { createFixtureFileHandle } from '../__fixtures__/fixtureLoader'
import { StoryWrapper } from '../shared/StoryWrapper'
import { createGalleryActor } from '../testing/actor'
import type { EditExportRequest, EditExportResponse } from './editExport.types'
import { createEditRenderer } from './editRenderer'
import { noEdits } from './edits'
import { parseImagePreviewMeta } from './header'
import { decodeOrientedBitmap } from './resizeBitmap'

export default {
  title: 'Image engine/Photo geometry',
  render: () => (
    <StoryWrapper>
      <section
        aria-label="Edited photos"
        css="display:grid;grid-template-columns:repeat(4, minmax(0, 180px)); gap:12px; align-items:center; justify-items:center;"
      />
    </StoryWrapper>
  ),
} satisfies Meta

async function album(context: StoryContext) {
  const I = createGalleryActor(context)
  const region = await I.see(role('region', 'Edited photos'))
  region.replaceChildren()
  return (source: OffscreenCanvas | ImageBitmap, label: string) => {
    const canvas = document.createElement('canvas')
    canvas.width = source.width
    canvas.height = source.height
    canvas.style.maxWidth = '100%'
    canvas.setAttribute('aria-label', label)
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(source, 0, 0)
    region.append(canvas)
    if (source instanceof ImageBitmap) source.close()
    return ctx.getImageData(0, 0, canvas.width, canvas.height)
  }
}

const colors = {
  R: [255, 0, 0, 255],
  G: [0, 255, 0, 255],
  B: [0, 0, 255, 255],
  Y: [255, 255, 0, 255],
}

function quadrants() {
  const photo = new OffscreenCanvas(160, 120)
  const ctx = photo.getContext('2d')!
  for (const [index, [r, g, b]] of Object.values(colors).entries()) {
    ctx.fillStyle = `rgb(${r},${g},${b})`
    ctx.fillRect((index % 2) * 80, Math.floor(index / 2) * 60, 80, 60)
  }
  return photo
}

function pixel(image: ImageData, x: number, y: number) {
  const i =
    4 *
    (Math.floor(y * image.height) * image.width + Math.floor(x * image.width))
  return Array.from(image.data.slice(i, i + 4))
}

async function exported(request: EditExportRequest) {
  const worker = new Worker(
    new URL('./editExport.worker.ts', import.meta.url),
    { type: 'module' },
  )
  try {
    const reply = await new Promise<EditExportResponse>((resolve, reject) => {
      worker.onmessage = (event) => resolve(event.data)
      worker.onerror = (event) =>
        reject(event.error ?? new Error(event.message))
      worker.postMessage(request)
    })
    if ('error' in reply) throw new Error(reply.error)
    return await createImageBitmap(reply.blob)
  } finally {
    worker.terminate()
  }
}

export const Quadrants: StoryObj = {
  play: async (context) => {
    const show = await album(context)
    const renderer = createEditRenderer()
    const photo = quadrants()
    try {
      renderer.load(await createImageBitmap(photo))
      await context.step('Turn and flip all four quadrants', async () => {
        for (const [i, order] of [
          'RGBY',
          'BRYG',
          'YBGR',
          'GYRB',
          'GRYB',
          'RBGY',
          'BYRG',
          'YGBR',
        ].entries()) {
          const turns = i % 4
          const image = show(
            renderer.draw({ ...noEdits, turns, flip: i >= 4 }),
            order,
          )
          await expect([image.width, image.height]).toEqual(
            turns % 2 ? [120, 160] : [160, 120],
          )
          for (const [j, key] of Array.from(order).entries()) {
            await expect(
              pixel(image, j % 2 ? 0.75 : 0.25, j < 2 ? 0.25 : 0.75),
            ).toEqual(colors[key as keyof typeof colors])
          }
        }
      })
      const crop = { x: 0.5, y: 0, width: 0.5, height: 0.5 }
      const edited = { ...noEdits, angle: 30, crop }
      await context.step(
        'Crop the green quadrant and straighten the whole frame',
        async () => {
          const green = show(renderer.draw({ ...noEdits, crop }), 'Green crop')
          await expect([green.width, green.height]).toEqual([80, 60])
          await expect(pixel(green, 0.1, 0.9)).toEqual(colors.G)
          const frame = show(
            renderer.draw(edited, { wholeFrame: true }),
            'Whole frame',
          )
          await expect([frame.width, frame.height]).toEqual([160, 120])
          await expect(pixel(frame, 0, 0)).toEqual([0, 0, 0, 0])
          await expect(pixel(frame, 0.6, 0.2)).toEqual(colors.R)
          const straight = show(
            renderer.draw({ ...noEdits, angle: 30 }),
            'Straightened',
          )
          await expect(pixel(straight, 0, 0)).toEqual(colors.R)
          await expect(pixel(straight, 0.6, 0.2)).toEqual(colors.R)
        },
      )
      await context.step(
        'Compare every pixel of the preview and full export, then limit the result',
        async () => {
          const edits = { ...edited, turns: 1, flip: true, contrast: 15 }
          const preview = show(renderer.draw(edits), 'Preview')
          const blob = await photo.convertToBlob()
          const request = {
            blob,
            meta: await parseImagePreviewMeta(blob),
            edits,
            type: 'image/png',
            ignoreExifOrientation: false,
          } as const
          const result = show(await exported(request), 'Export')
          await expect([result.width, result.height]).toEqual([
            preview.width,
            preview.height,
          ])
          await expect(result.data).toEqual(preview.data)
          const small = show(
            await exported({ ...request, maxLongEdge: 37 }),
            'Small export',
          )
          await expect([small.width, small.height]).toEqual([28, 37])
          await expect(pixel(small, 0.5, 0.5)).toEqual(pixel(preview, 0.5, 0.5))
        },
      )
    } finally {
      renderer.dispose()
    }
  },
}

export const ExifOrientation: StoryObj = {
  play: async (context) => {
    const show = await album(context)
    const renderer = createEditRenderer()
    let reference: ImageData | undefined
    try {
      for (const ignoreExifOrientation of [false, true]) {
        await context.step(
          ignoreExifOrientation
            ? 'Decode stored pixels and apply orientation by hand'
            : 'Decode with EXIF orientation',
          async () => {
            for (let index = 1; index <= 8; index++) {
              const file = await createFixtureFileHandle(
                'tier-a',
                `exif/Landscape_${index}.jpg`,
              ).getFile()
              const meta = await parseImagePreviewMeta(file)
              await expect(meta?.exif?.Orientation).toBe(String(index))
              const target =
                ignoreExifOrientation && index >= 5
                  ? { width: 120, height: 180 }
                  : { width: 180, height: 120 }
              const { bitmap } = await decodeOrientedBitmap(file, meta, {
                ignoreExifOrientation,
                target,
              })
              renderer.load(bitmap)
              const image = show(
                renderer.draw({
                  ...noEdits,
                  turns: ignoreExifOrientation
                    ? [0, 0, 2, 2, 1, 1, 3, 3][index - 1]
                    : 0,
                  flip: ignoreExifOrientation && [2, 4, 5, 7].includes(index),
                  angle: 12,
                  crop: { x: 0.08, y: 0.19, width: 0.7, height: 0.65 },
                }),
                file.name,
              )
              reference ??= image
              await expect([image.width, image.height]).toEqual([
                reference.width,
                reference.height,
              ])
              // The eight JPEGs encode the same scene with different compression artifacts.
              let error = 0
              for (let i = 0; i < image.data.length; i++)
                error += Math.abs(image.data[i] - reference.data[i])
              await expect(error / image.data.length).toBeLessThan(3)
            }
          },
        )
      }
    } finally {
      renderer.dispose()
    }
  },
}
