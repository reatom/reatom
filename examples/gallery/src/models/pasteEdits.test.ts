import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { clearStack, context, wrap } from '@reatom/core'
import { beforeEach, expect, test } from 'vitest'

import { createMockImage, mockFolderTree } from '../__fixtures__/mockData'
import { noEdits } from '../image-engine/edits'
import { loadGalleryState } from '../shared/testSetup'
import { clearSelection, currentImages, selectImage } from './collection'
import {
  canUndoPaste,
  copyEdits,
  pasteEdits,
  pasteStatus,
  undoPaste,
} from './pasteEdits'

beforeEach(() => clearStack())

const fixtures = join(import.meta.dirname, '../__fixtures__/images/tier-a')
const bytes = {
  jpg: await readFile(join(fixtures, 'exif/Landscape_1.jpg')),
  gif: await readFile(join(fixtures, 'gif/clock.gif')),
  png: await readFile(join(fixtures, 'web/apng.png')),
  broken: Buffer.from('broken'),
}
const handle = (name: string, kind: keyof typeof bytes) =>
  ({
    name,
    getFile: async () => new File([bytes[kind]], name),
  }) as unknown as FileSystemFileHandle

const crop = { x: 0, y: 0, width: 0.5, height: 0.5 }

function openFolder(...names: string[]) {
  loadGalleryState({
    tree: {
      ...mockFolderTree,
      images: names.map((name) => {
        const kind = name.startsWith('broken') ? 'broken' : name.split('.')[1]
        const fileHandle = handle(name, kind as keyof typeof bytes)
        return createMockImage({ name, fileHandle })
      }),
      children: [],
      imageCount: names.length,
    },
  })
  const photos = currentImages()
  return names.map((name) => photos.find((x) => x.source.name === name)!)
}

type Photo = ReturnType<typeof openFolder>[number]
function edit(photo: Photo, patch: Partial<typeof noEdits>) {
  photo.editHistory.change(patch)
  photo.editHistory.commit()
}
function copyFrom(photo: Photo) {
  clearSelection()
  selectImage(photo)
  copyEdits()
  clearSelection()
}

test('a paste gives light and colour to every selected photo', () =>
  context.start(async () => {
    const [a, b, c, d] = openFolder('a.jpg', 'b.jpg', 'c.jpg', 'd.jpg')
    edit(a!, { exposure: 40, saturation: -100, crop })
    edit(b!, { contrast: 20, turns: 1 })
    copyFrom(a!)
    selectImage(b!)
    selectImage(c!)
    await wrap(pasteEdits())

    expect(b!.edits()).toEqual({
      ...noEdits,
      exposure: 40,
      saturation: -100,
      turns: 1,
    })
    expect(c!.edits()).toEqual({ ...noEdits, exposure: 40, saturation: -100 })
    expect(d!.edits()).toBe(null)
    expect(pasteStatus()).toBe('Pasted to 2')
  }))

test('undo restores each photo, but not one that was edited since', () =>
  context.start(async () => {
    const [a, b, c, d] = openFolder('a.jpg', 'b.jpg', 'c.jpg', 'd.jpg')
    edit(a!, { exposure: 40 })
    edit(b!, { contrast: 20 })
    copyFrom(a!)
    for (const photo of [b!, c!, d!]) selectImage(photo)
    await wrap(pasteEdits())
    edit(c!, { shadows: 30 })
    edit(d!, { crop })
    undoPaste()

    expect(b!.edits()).toEqual({ ...noEdits, contrast: 20 })
    expect(c!.edits()).toEqual({ ...noEdits, exposure: 40, shadows: 30 })
    expect(d!.edits()).toEqual({ ...noEdits, crop })
    expect(canUndoPaste()).toBe(false)
  }))

test('files that cannot be edited are skipped and counted', () =>
  context.start(async () => {
    const [a, b, c, broken] = openFolder(
      'a.jpg',
      'b.gif',
      'c.png',
      'broken.jpg',
    )
    edit(a!, { exposure: 40 })
    copyFrom(a!)
    for (const photo of [a!, b!, c!, broken!]) selectImage(photo)
    await wrap(pasteEdits())
    expect(b!.edits()).toBe(null)
    expect(c!.edits()).toBe(null)
    expect(broken!.edits()).toBe(null)
    expect(pasteStatus()).toBe('Pasted to 1, skipped 3')
  }))

test('the same paste again keeps the undo of the first one', () =>
  context.start(async () => {
    const [a, b] = openFolder('a.jpg', 'b.jpg')
    edit(a!, { exposure: 40 })
    copyFrom(a!)
    selectImage(b!)
    await wrap(pasteEdits())
    await wrap(pasteEdits())
    undoPaste()
    expect(b!.edits()).toBe(null)
  }))

test('another folder ends a paste and its undo', () =>
  context.start(async () => {
    const [a, b] = openFolder('a.jpg', 'b.jpg')
    edit(a!, { exposure: 40 })
    copyFrom(a!)
    selectImage(b!)
    const pasting = pasteEdits()
    openFolder('c.jpg')
    await wrap(pasting)
    expect(b!.edits()).toBe(null)
    expect(canUndoPaste()).toBe(false)
  }))

test('a paste does not replace an edit that was made while it read the files', () =>
  context.start(async () => {
    const [a, b, c] = openFolder('a.jpg', 'b.jpg', 'c.jpg')
    edit(a!, { exposure: 20 })
    copyFrom(a!)
    for (const photo of [b!, c!]) selectImage(photo)
    const pasting = pasteEdits()
    edit(b!, { exposure: 100 })
    await wrap(pasting)
    expect(b!.edits()?.exposure).toBe(100)
    expect(c!.edits()?.exposure).toBe(20)
    expect(pasteStatus()).toBe('Pasted to 1, skipped 1')
  }))
