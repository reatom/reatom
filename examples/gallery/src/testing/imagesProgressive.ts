import { waitFor } from '@testing-library/dom'
import { button, role, type StoryContext, text } from 'kahraman'
import { expect } from 'storybook/test'

import { createGalleryActor } from './actor'

const photos = role('region', 'Photos')
const scanning = role('status', 'Scanning folder')

function decoded(element: HTMLElement) {
  if (
    !(element instanceof HTMLImageElement) ||
    !element.naturalWidth ||
    !element.isConnected
  ) {
    throw new Error('Expected a mounted, decoded thumbnail')
  }
  return element
}

export function createProgressiveActor(context: StoryContext) {
  const originals = new Map<string, { image: HTMLImageElement; url: string }>()
  let height: number
  return createGalleryActor(context).extend((I) => ({
    async rememberThumbnails(...files: string[]) {
      for (const file of files) {
        const element = await I.see(role('img', file).wait())
        const image = await waitFor(() => decoded(element))
        originals.set(file, { image, url: image.src })
      }
    },
    async seeSameThumbnails(...files: string[]) {
      // Retrying would conceal a blank frame while a replacement loads.
      for (const file of files) {
        const image = decoded(await I.see(role('img', file)))
        await expect(image).toBe(originals.get(file)?.image)
      }
    },
    async seeUpgradedThumbnail(file: string, width: number) {
      const image = decoded(await I.see(role('img', file)))
      await expect(image).toBe(originals.get(file)?.image)
      await expect(image.src).not.toBe(originals.get(file)?.url)
      await waitFor(() => expect(image.naturalWidth).toBe(width))
    },
    async seeFilesInOrder(...files: string[]) {
      const cards = files.map((file) => role('img', file))
      let previous: HTMLElement | undefined
      for (const card of cards) {
        const current = await I.see(card.wait())
        if (previous)
          await expect(
            previous.compareDocumentPosition(current) &
              Node.DOCUMENT_POSITION_FOLLOWING,
          ).toBeTruthy()
        previous = current
      }
      await I.seeNumberOfElements(role('img').all(), files.length)
    },
    openFolder: (folder: string) => I.click(button(`Open ${folder}`)),
    toggleSubfolders: () => I.click(button('Toggle subfolders')),
    publishNextBatch: () => I.click(button('Parse next batch')),
    reverseOrder: () => I.click(button('Reverse order')),
    upgradeQuality: () => I.click(button('Upgrade image quality')),
    async scrollToBottom() {
      const region = await I.see(photos)
      height = region.scrollHeight
      await expect(height).toBeGreaterThan(region.clientHeight)
      region.scrollTop = height
    },
    async scrollToMiddle(file: string) {
      const region = await I.see(photos)
      region.scrollTop = region.scrollHeight / 2
      await I.see(button(`Open ${file}`).wait())
    },
    async seeMountedCard(file: string) {
      await I.see(button(`Open ${file}`).wait())
    },
    async scrollBackToTop(file: string) {
      const region = await I.see(photos)
      await I.dontSee(button(`Open ${file}`))
      region.scrollTop = 0
      await I.see(button(`Open ${file}`).wait())
    },
    async seeSameScrollHeight() {
      const region = await I.see(photos)
      await expect(region.scrollHeight).toBe(height)
      await expect(region.scrollTop + region.clientHeight).toBeCloseTo(
        height,
        0,
      )
    },
    startScan: () => I.click(button('Open 1200 images')),
    releaseNextBatch: () => I.click(button('Continue parsing')),
    stopScan: () => I.click(button('Stop parsing')),
    async seeScanStart() {
      const spinner = await I.see(scanning.wait())
      await expect(spinner.parentElement).toHaveAttribute(
        'id',
        'gallery-folder-count',
      )
      await expect(spinner.parentElement).toHaveTextContent('0 images')
      await I.dontSee(text('No images found'))
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const animations = spinner.getAnimations()
        await expect(animations).toHaveLength(1)
        await expect(animations[0]!.playState).toBe('running')
        const transform = getComputedStyle(spinner).transform
        await waitFor(() =>
          expect(getComputedStyle(spinner).transform).not.toBe(transform),
        )
      }
    },
    async seeStillScanningBetween(min: number, max: number) {
      const parsed = await I.see(role('status', 'Parsed images'))
      await waitFor(() => {
        const count = Number(parsed.textContent)
        if (!(count >= min && count <= max))
          throw new Error(`Parsed ${count}, expected ${min}–${max}`)
      })
      await I.see(scanning)
      await expect(await I.see(role('status', 'Scan state'))).toHaveTextContent(
        'Parsing',
      )
    },
    async seeScanStopped() {
      await I.waitExit(scanning)
      await expect(await I.see(role('status', 'Scan state'))).toHaveTextContent(
        'Complete',
      )
      await expect(
        await I.see(role('status', 'Parsed images')),
      ).toHaveTextContent(/^0$/)
      await I.dontSee(role('img', 'b.png'))
    },
  }))
}

export function createColumnActor(context: StoryContext) {
  let checkbox: HTMLElement, header: HTMLElement, cell: HTMLElement
  return createGalleryActor(context).extend((I) => ({
    readArtist: () => I.click(button('Read artist column')),
    discoverCamera: () => I.click(button('Discover camera column')),
    async focusColumn(name: string, value: string) {
      checkbox = await I.see(role('checkbox', name).wait())
      header = await I.see(role('columnheader', name))
      cell = await I.see(role('cell', value))
      checkbox.focus()
      await expect(checkbox).toHaveFocus()
    },
    async seeColumn(name: string, value: string) {
      await I.seeChecked(role('checkbox', name).wait())
      await I.see(role('columnheader', name))
      await I.see(role('cell', value))
    },
    async seeSameFocusedColumn(name: string) {
      await expect(await I.see(role('checkbox', name))).toBe(checkbox)
      await expect(checkbox).toHaveFocus()
      await expect(await I.see(role('columnheader', name))).toBe(header)
    },
    async seeSameCell(value: string) {
      await expect(await I.see(role('cell', value))).toBe(cell)
    },
    toggleColumn: (name: string) => I.click(role('checkbox', name)),
    async seeColumnHidden(name: string) {
      await I.see(role('checkbox', name).options({ checked: false }))
      await I.dontSee(role('columnheader', name))
    },
  }))
}
