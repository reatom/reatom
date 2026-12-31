import {
  clearStack,
  context,
  createMemStorage,
  withLocalStorage,
  wrap,
} from '@reatom/core'
import { beforeEach, expect, test } from 'vitest'

import { createMockImage } from '../__fixtures__/mockData'
import { noEdits } from '../image-engine/edits'
import { chooseAspect, moveCrop, turn } from '../image-engine/geometry'
import { reatomCrop } from './crop'
import { reatomGalleryImage } from './image'
import { ignoreExifOrientation } from './preferences'

beforeEach(() => clearStack())

const open = () => reatomGalleryImage(createMockImage({ name: 'a.jpg' }))

function drag(photo: ReturnType<typeof open>, ...amounts: number[]) {
  for (const exposure of amounts) photo.editHistory.change({ exposure })
  photo.editHistory.commit()
}

test('a drag is one undo step, and a drag back to its start is none', () =>
  context.start(async () => {
    const photo = open()
    drag(photo, 5, 20, 40)
    await wrap(Promise.resolve())
    drag(photo, 60, 40)
    await wrap(Promise.resolve())
    photo.editHistory.change({ contrast: 10 })
    photo.editHistory.commit()

    photo.editHistory.undo()
    expect(photo.edits()).toEqual({ ...noEdits, exposure: 40 })
    photo.editHistory.undo()
    expect(photo.edits()).toBe(null)
    expect(photo.editHistory.canUndo()).toBe(false)

    photo.editHistory.redo()
    photo.editHistory.redo()
    expect(photo.edits()).toEqual({ ...noEdits, exposure: 40, contrast: 10 })
    expect(photo.editHistory.canRedo()).toBe(false)
  }))

test('undo during a drag returns to the start of the drag', () =>
  context.start(() => {
    const photo = open()
    drag(photo, 30)
    photo.editHistory.change({ exposure: 80 })
    photo.editHistory.undo()
    expect(photo.edits()?.exposure).toBe(30)
  }))

test('a new change after undo drops the steps that could be redone', () =>
  context.start(() => {
    const photo = open()
    drag(photo, 30)
    photo.editHistory.undo()
    drag(photo, -10)
    photo.editHistory.redo()
    expect(photo.edits()?.exposure).toBe(-10)
  }))

test('edits return with a new handle of the same file', () =>
  context.start(() => {
    withLocalStorage.storageAtom.set(createMemStorage({ name: 'test' }))
    drag(open(), 30)
    expect(open().edits()).toEqual({ ...noEdits, exposure: 30 })
    expect(open().editHistory.canUndo()).toBe(false)
  }))

test('a slider that returns to its start keeps the steps to redo', () =>
  context.start(() => {
    const photo = open()
    drag(photo, 30)
    photo.editHistory.undo()
    photo.editHistory.change({ contrast: 1 })
    expect(photo.editHistory.canRedo()).toBe(false)
    photo.editHistory.change({ contrast: 0 })
    photo.editHistory.commit()
    photo.editHistory.redo()
    expect(photo.edits()?.exposure).toBe(30)
  }))

test('undo does not erase changes from another tab', () =>
  context.start(async () => {
    const photo = open()
    drag(photo, 40)
    // The storage delivers what the other tab wrote: a change and its undo.
    photo.edits.set({ ...noEdits, exposure: -10 })
    await wrap(Promise.resolve())
    photo.edits.set({ ...noEdits, exposure: 40 })
    await wrap(Promise.resolve())
    expect(photo.editHistory.canUndo()).toBe(false)
    photo.editHistory.undo()
    expect(photo.edits()?.exposure).toBe(40)

    drag(photo, 10)
    photo.editHistory.undo()
    expect(photo.edits()?.exposure).toBe(40)
  }))

test('a stored recipe with wrong values cannot break the photo', () =>
  context.start(() => {
    const photo = open()
    photo.editHistory.change({ exposure: NaN, contrast: 900 })
    expect(photo.edits()).toEqual({ ...noEdits, contrast: 100 })
  }))

test('sliders back at zero mean a photo without edits', () =>
  context.start(() => {
    const photo = open()
    drag(photo, 30)
    drag(photo, 0)
    expect(photo.edits()).toBe(null)
  }))

test('a crop keeps the orientation setting that it was made with', () =>
  context.start(() => {
    const photo = open()
    const crop = reatomCrop(photo, () => ({ width: 600, height: 400 }))
    const kept = { x: 0, y: 0, width: 0.5, height: 0.5 }
    ignoreExifOrientation.setTrue()
    crop.apply({ ...crop.edits(), crop: kept })
    expect(photo.media.ignoreOrientation()).toBe(true)

    ignoreExifOrientation.setFalse()
    expect(photo.media.ignoreOrientation()).toBe(true)
    crop.apply(turn(crop.edits(), 1))
    expect(photo.media.ignoreOrientation()).toBe(true)

    // Without geometry the photo follows the setting again.
    photo.editHistory.change({ ...noEdits, exposure: 10 })
    expect(photo.media.ignoreOrientation()).toBe(false)
  }))

test('a crop drag keeps the light that another tab has changed', () =>
  context.start(async () => {
    const photo = open()
    photo.editHistory.apply({ exposure: 20 })
    const crop = reatomCrop(photo, () => ({ width: 600, height: 400 }))
    crop.apply(chooseAspect(crop.edits(), crop.sourceSize(), '1:1'))
    // The overlay computes every step from the recipe at the start of the drag.
    const start = crop.edits()
    crop.change(moveCrop(start, crop.sourceSize(), 0.05, 0))
    photo.edits.set({ ...photo.edits()!, exposure: 100 })
    await wrap(Promise.resolve())
    crop.change(moveCrop(start, crop.sourceSize(), 0.1, 0))
    crop.commit()
    expect(photo.edits()?.exposure).toBe(100)
    expect(photo.edits()?.crop?.x).toBeCloseTo(start.crop!.x + 0.1)
  }))
