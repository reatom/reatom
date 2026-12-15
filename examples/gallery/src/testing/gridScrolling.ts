import { top } from '@reatom/core'
import { button, role, type StoryContext } from 'kahraman'
import { expect, waitFor } from 'storybook/test'

import { createMockImage, mockFolderTree } from '../__fixtures__/mockData'
import { gridColumns, visibleImages } from '../model'
import { loadGalleryState } from '../shared/testSetup'
import { createGalleryActor } from './actor'

// Metadata only. This probe measures virtualization and load priority, never pixels.
export function loadLongFolder(count: number) {
  const images = Array.from({ length: count }, (_, index) =>
    createMockImage({ name: `photo-${String(index).padStart(3, '0')}.png` }),
  )
  loadGalleryState({
    tree: { ...mockFolderTree, images, children: [], imageCount: count },
  })
  gridColumns.set(4)
}

const frames = new WeakMap<HTMLElement, ReturnType<typeof top>>()
export function bindScrollport(element: HTMLElement) {
  frames.set(element, top())
  return () => {
    frames.delete(element)
  }
}

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
const search = role('searchbox', 'Search images')

export function createScrollingActor(context: StoryContext) {
  const outer = context.canvasElement.querySelector<HTMLElement>(
    '[role="region"][aria-label="Photos"]',
  )!
  const frame = frames.get(outer)!
  const port = () => outer.querySelector('table')?.parentElement ?? outer
  const cards = () =>
    Array.from(outer.querySelectorAll<HTMLElement>('[data-selected]'))
  const offset = (item: HTMLElement) =>
    item.getBoundingClientRect().top -
    outer.getBoundingClientRect().top -
    parseFloat(getComputedStyle(outer).paddingTop)
  let first: string
  let height: number
  let anchor: string
  let position: number
  let mode: 'grid' | 'list' | 'table' = 'grid'
  function photo(file: string) {
    return role(mode === 'table' ? 'row' : 'button', `Open ${file}`).within(
      role('region', 'Photos'),
    )
  }
  function checkAnchor() {
    const item = cards().find(
      (card) => card.getAttribute('aria-label') === anchor,
    )
    expect(item).toBeDefined()
    expect(Math.abs(offset(item!) - position)).toBeLessThan(2)
  }
  return createGalleryActor(context).extend((I) => ({
    async switchTo(view: 'list' | 'table') {
      await I.click(button(`${view} view`).within(role('group', 'View mode')))
      await expect(outer.querySelector('[data-view-mode]')).toHaveAttribute(
        'data-view-mode',
        view,
      )
      mode = view
    },
    async seeFirstPhoto(file: string) {
      first = file
      await I.see(photo(file).wait())
      await waitFor(() =>
        expect(port().scrollHeight).toBeGreaterThan(port().clientHeight),
      )
    },
    async seeFewerThanMountedPhotos(limit: number) {
      await expect(cards().length).toBeLessThan(limit)
    },
    async setGridColumns(count: number) {
      frame.run(() => gridColumns.set(count))
      await waitFor(() => {
        expect(cards().length).toBeGreaterThan(count)
        expect(cards().length % count).toBe(0)
        expect(offset(cards()[count]!)).toBeGreaterThan(offset(cards()[0]!))
        expect(offset(cards()[count - 1]!)).toBe(offset(cards()[0]!))
      })
    },
    async scrollToMiddle() {
      height = port().scrollHeight
      port().scrollTop = height / 2
    },
    async seeMiddlePhoto(file: string) {
      await I.see(photo(file).wait())
      await I.dontSee(photo(first))
    },
    async rememberFirstVisiblePhoto() {
      const item = cards().find(
        (card) => offset(card) + card.getBoundingClientRect().height > 0,
      )!
      anchor = item.getAttribute('aria-label')!
      position = offset(item)
    },
    async resizeGridAndKeepPhotoInPlace(
      width: number,
      columns: number | 'auto',
    ) {
      frame.run(() => gridColumns.set(columns === 'auto' ? 0 : columns))
      outer.style.width = `${width}px`
      await waitFor(checkAnchor)
    },
    async dragGridAndKeepPhotoInPlace(widths: number[]) {
      // Sample every frame during the drag. A settled position could hide a jump.
      // Start inside a frame so ResizeObserver runs before the next sample.
      await nextFrame()
      for (const width of widths) {
        outer.style.width = `${width}px`
        await nextFrame()
        checkAnchor()
      }
    },
    async scrollToEnd() {
      port().scrollTop = port().scrollHeight
    },
    async seeLastPhoto(file: string) {
      await I.see(photo(file).wait())
      await I.dontSee(photo(first))
    },
    async seeStableScrollHeight() {
      await expect(Math.abs(port().scrollHeight - height)).toBeLessThan(3)
    },
    async seePreviewPriority(file: string, priority: 'off' | 'high') {
      const actual = frame.run(() =>
        visibleImages()
          .find((image) => image.source.name === file)
          ?.previewLoadPriority(),
      )
      await expect(actual).toBe(priority)
    },
    async searchFor(query: string) {
      await I.fill(search, query)
    },
    async seeOnlyPhoto(file: string) {
      await I.see(photo(file).wait())
      await expect(cards()).toHaveLength(1)
    },
    async clearSearch() {
      await I.clear(search)
      await waitFor(() => expect(cards().length).toBeGreaterThan(1))
    },
  }))
}
