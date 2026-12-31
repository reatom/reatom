import { clearStack, context } from '@reatom/core'
import { expect, test, vi } from 'vitest'

vi.hoisted(() => {
  if (typeof globalThis.HTMLElement === 'undefined') {
    Object.defineProperty(globalThis, 'HTMLElement', {
      configurable: true,
      value: class HTMLElement {},
    })
  }
})

import { createMockImage } from '../__fixtures__/mockData'
import { keyboardActivate } from '../a11y'
import { reatomGalleryImage } from './image'
import { handleKeyboardShortcut } from './keyboardShortcuts'
import { handleLightboxKeyDown } from './lightbox'
import { editorOpen, lightboxImage, lightboxOpen } from './lightboxState'
import { themePack } from './preferences'
import { slideshowPlaying } from './slideshow'

test.beforeEach(() => clearStack())

test('Space after a handled row activation does not start the slideshow', () =>
  context.start(() => {
    const row = {}
    const event = {
      key: ' ',
      target: row,
      currentTarget: row,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true
      },
      stopPropagation: vi.fn(),
    }

    keyboardActivate(() =>
      lightboxImage.set(reatomGalleryImage(createMockImage())),
    )['on:keydown'](event as unknown as KeyboardEvent)
    handleKeyboardShortcut(event as unknown as KeyboardEvent)

    expect(event.stopPropagation).toHaveBeenCalledTimes(1)
    expect(lightboxOpen()).toBe(true)
    expect(slideshowPlaying()).toBe(false)
  }))

test('document Space shortcut honors defaultPrevented', () =>
  context.start(() => {
    lightboxImage.set(reatomGalleryImage(createMockImage()))

    handleKeyboardShortcut({
      key: ' ',
      defaultPrevented: true,
      target: {},
      preventDefault: vi.fn(),
    } as unknown as KeyboardEvent)

    expect(slideshowPlaying()).toBe(false)
  }))

test('Space does not start the slideshow behind the open editor', () =>
  context.start(() => {
    lightboxImage.set(reatomGalleryImage(createMockImage()))
    const press = (handle: (event: KeyboardEvent) => void) =>
      handle({
        key: ' ',
        defaultPrevented: false,
        target: {},
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
      } as unknown as KeyboardEvent)

    editorOpen.setTrue()
    press(handleLightboxKeyDown)
    expect(slideshowPlaying()).toBe(false)
    press(handleKeyboardShortcut)
    expect(slideshowPlaying()).toBe(false)

    editorOpen.setFalse()
    press(handleLightboxKeyDown)
    expect(slideshowPlaying()).toBe(true)
  }))

test('P cycles theme pack', () =>
  context.start(() => {
    themePack.setPaper()

    handleKeyboardShortcut({
      key: 'p',
      target: {},
      preventDefault: vi.fn(),
    } as unknown as KeyboardEvent)

    expect(themePack()).toBe('polaroid')
  }))
