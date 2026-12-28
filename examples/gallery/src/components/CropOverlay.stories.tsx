import { effect } from '@reatom/core'
import type { Meta, StoryObj } from '@storybook/html'
import { button, role } from 'kahraman'
import { expect } from 'storybook/test'

import landscape from '../__fixtures__/images/tier-a/exif/Landscape_1.jpg'
import { createEditRenderer } from '../image-engine/editRenderer'
import { Button } from '../design-system'
import { frameSize } from '../image-engine/geometry'
import { reatomCrop } from '../models/crop'
import { reatomEdits, reatomEditHistory } from '../models/edits'
import { StoryWrapper } from '../shared/StoryWrapper'
import { createGalleryActor } from '../testing/actor'
import { CropControls } from './CropControls'
import { CropOverlay } from './CropOverlay'

export default {
  title: 'Components/CropOverlay',
  loaders: [
    async () => {
      const photo = new Image()
      photo.src = landscape
      await photo.decode()
      return { photo }
    },
  ],
  render: (_, context) => {
    const photo: HTMLImageElement = context.loaded.photo
    const size = { width: photo.naturalWidth, height: photo.naturalHeight }
    const edits = reatomEdits('example.crop', 'example.edits')
    const editHistory = reatomEditHistory(edits, 'example.history')
    const crop = reatomCrop({ edits, editHistory }, () => size)
    return (
      <StoryWrapper mode="dark">
        <div css="display:flex;flex-wrap:wrap;gap:32px;align-items:start">
          <div
            css="position:relative;width:min(60vw,450px);transform:scale(1.05);transform-origin:top left"
            style:aspect-ratio={() => {
              const frame = frameSize(crop.edits(), size)
              return frame.width / frame.height
            }}
          >
            <canvas
              role="img"
              aria-label="Landscape"
              css="width:100%;height:100%;display:block"
              ref={(canvas) => {
                const source = new OffscreenCanvas(900, 600)
                source.getContext('2d')!.drawImage(photo, 0, 0, 900, 600)
                const renderer = createEditRenderer()
                renderer.load(source.transferToImageBitmap())
                const ctx = canvas.getContext('bitmaprenderer')!
                const draw = effect(() => {
                  const frame = renderer.draw(crop.edits(), {
                    wholeFrame: true,
                  })
                  ctx.transferFromImageBitmap(frame.transferToImageBitmap())
                }, 'example.draw')
                return () => {
                  draw.unsubscribe()
                  renderer.dispose()
                }
              }}
            />
            <CropOverlay crop={crop} zoom={() => 1.05} />
          </div>
          <div css="width:280px;display:grid;gap:16px">
            <CropControls crop={crop} />
            <Button
              label="Undo"
              disabled={() => !editHistory.canUndo()}
              onClick={editHistory.undo}
            />
          </div>
        </div>
      </StoryWrapper>
    )
  },
} satisfies Meta

const frame = role('group', 'Crop frame')

export const Keyboard: StoryObj = {
  play: async (context) => {
    const I = createGalleryActor(context)
    await I.click(button('3:2'))
    await I.click(button('Rotate right'))
    await I.seeAttribute(button('2:3'), 'aria-pressed', 'true')
    await I.click(button('Undo'))
    await I.seeAttribute(button('3:2'), 'aria-pressed', 'true')
    await I.click(button('Original'))
    await I.seeAttribute(button('Original'), 'aria-pressed', 'true')
    await expect(await I.see(button('Undo'))).toBeDisabled()
    const box = await I.see(frame)
    box.focus()
    const before = box.getBoundingClientRect()
    await I.press('{Shift>}{ArrowLeft}{/Shift}')
    const resized = box.getBoundingClientRect()
    await expect(resized.width).toBeCloseTo(before.width - 1, 1)
    await expect(resized.width / resized.height).toBeCloseTo(1.5, 2)
    await I.press('{ArrowRight}')
    await expect(box.getBoundingClientRect().left).toBeCloseTo(
      resized.left + 1,
      1,
    )
    await I.click(button('16:9'))
    await I.click(button('Swap sides of the ratio'))
    await I.seeAttribute(button('9:16'), 'aria-pressed', 'true')
    const portrait = box.getBoundingClientRect()
    await expect(portrait.width / portrait.height).toBeCloseTo(9 / 16, 3)
    await I.click(button('Flip horizontally'))
    await I.click(button('Rotate left'))
    await I.seeAttribute(button('16:9'), 'aria-pressed', 'true')
    await I.click(button('Rotate right'))
    await I.seeAttribute(button('9:16'), 'aria-pressed', 'true')
    const angle = await I.see(role('slider', 'Straighten'))
    if (!import.meta.env.VITEST) return
    const { userEvent } = await import('vitest/browser')
    angle.focus()
    await userEvent.keyboard('{ArrowRight}')
    await expect(angle).toHaveValue('0.1')
  },
}

export const Drag: StoryObj = {
  play: async (context) => {
    const I = createGalleryActor(context)
    await I.click(button('1:1'))
    const box = await I.see(frame)
    const undo = await I.see(button('Undo'))
    await expect(undo).toBeEnabled()
    if (!import.meta.env.VITEST) return
    // Native capture needs a real pointer ID.
    const { userEvent } = await import('vitest/browser')
    const corner = box.querySelector<HTMLElement>('[data-handle="se"]')!
    const photo = await I.see(role('img', 'Landscape'))
    const original = box.getBoundingClientRect()
    await expect(original.width).toBeCloseTo(
      photo.getBoundingClientRect().height,
      1,
    )
    photo.parentElement!.style.width = '300px'
    const before = box.getBoundingClientRect()
    await expect(before.width).toBeCloseTo(210, 1)
    await expect(corner.getBoundingClientRect().width).toBeCloseTo(24, 1)
    await userEvent.dragAndDrop(corner, box)
    const after = box.getBoundingClientRect()
    await expect(after.width).toBeCloseTo(before.width / 2, 0)
    await expect(after.width).toBeCloseTo(after.height, 1)
    await userEvent.dragAndDrop(box, undo)
    await expect(box.getBoundingClientRect().left).toBeGreaterThan(after.left)
    await I.click(button('Undo'))
    await expect(box.getBoundingClientRect().left).toBeCloseTo(after.left, 1)
    await expect(box.getBoundingClientRect().width).toBeCloseTo(after.width, 1)
    await I.click(button('Undo'))
    await expect(box.getBoundingClientRect().width).toBeCloseTo(before.width, 1)
    await I.click(button('Undo'))
    await expect(undo).toBeDisabled()
    await expect(box.getBoundingClientRect().width).toBeCloseTo(315, 1)
  },
}
