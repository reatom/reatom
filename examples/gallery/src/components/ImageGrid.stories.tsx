import type { Meta, StoryObj } from '@storybook/html'

import { context, top } from '@reatom/core'
import { expect, userEvent } from 'storybook/test'

import {
  createMockImage,
  mockEmptyFolder,
  mockFolderTree,
} from '../__fixtures__/mockData'
import { Button } from '../design-system'
import {
  gridColumns,
  lightboxOpen,
  searchQuery,
  viewMode,
  visibleImages,
} from '../model'
import { StoryWrapper } from '../shared/StoryWrapper'
import { createMyself, type Locator } from '../shared/test'
import { loadGalleryState } from '../shared/testSetup'
import { ImageGrid } from './ImageGrid'

const waitForFrame = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve())
  })

const loc = {
  firstImageAppears: (canvas) =>
    canvas.findByRole('button', { name: 'Open photo1.jpg' }),
  noImagesTextAppears: (canvas) => canvas.findByText('No images found'),
} satisfies Record<string, Locator>

const I = createMyself((I) => ({
  seeImages: async () => {
    await I.see(loc.firstImageAppears)
  },
  seeNoImages: async () => {
    await I.see(loc.noImagesTextAppears)
  },
}))

const meta: Meta = {
  title: 'Components/ImageGrid',
  loaders: [(ctx) => void I.init(ctx)],
}

export default meta

type Story = StoryObj

const renderImageGrid = () => (
  <StoryWrapper>
    <div style="padding: 20px;">
      <ImageGrid />
    </div>
  </StoryWrapper>
)

export const WithImages: Story = {
  render: () => {
    loadGalleryState({ tree: mockFolderTree })
    return renderImageGrid()
  },
  play: async () => {
    await I.seeImages()
  },
}

export const EmptyState: Story = {
  render: () => {
    loadGalleryState({ tree: mockEmptyFolder })
    return renderImageGrid()
  },
  play: async () => {
    await I.seeNoImages()
  },
}

export const SelectionCheckbox: Story = {
  render: () => {
    loadGalleryState({ tree: mockFolderTree })
    return renderImageGrid()
  },
  play: async () => {
    await I.seeImages()
  },
}

export const NestedControlKeyboard: Story = {
  render: () => {
    loadGalleryState({ tree: mockFolderTree })
    return renderImageGrid()
  },
  play: async () => {
    const card = await I.see(loc.firstImageAppears)
    const select = await I.see((canvas) =>
      canvas.findByRole('checkbox', { name: 'Select photo1.jpg' }),
    )
    select.focus()
    await waitForFrame()
    await userEvent.keyboard(' ')
    await waitForFrame()
    await expect(select).toHaveAttribute('aria-checked', 'true')
    await expect(card).toHaveAttribute('data-selected', 'true')
    const lightboxWasOpened = context.start(() => lightboxOpen())
    await expect(lightboxWasOpened).toBe(false)
  },
}

export const DenseGridKeyboardLoupe: Story = {
  render: () => {
    loadGalleryState({ tree: mockFolderTree })
    gridColumns.set(12)
    return (
      <StoryWrapper>
        <div style="padding: 20px; width: 600px;">
          <Button label="Before grid" appearance="quiet" onClick={() => {}} />
          <ImageGrid />
        </div>
      </StoryWrapper>
    )
  },
  play: async () => {
    try {
      const card = await I.see((canvas) =>
        canvas.findByRole('button', { name: 'Open Hiring plan.jpg' }),
      )
      await expect(card.closest('[data-view-mode]')).toHaveAttribute(
        'data-density',
        'micro',
      )
      await expect(card.querySelector('[data-caption]')).not.toBeVisible()

      const beforeGrid = await I.see((canvas) =>
        canvas.findByRole('button', { name: 'Before grid' }),
      )
      beforeGrid.focus()
      const { userEvent: trustedUserEvent } = await import('vitest/browser')
      await trustedUserEvent.tab()
      await waitForFrame()
      await expect(document.activeElement?.getAttribute('aria-label')).toBe(
        card.getAttribute('aria-label'),
      )

      const loupe = document.getElementById('gallery-loupe')
      await expect(loupe).toHaveAttribute('data-open', 'true')
      await expect(loupe?.querySelector('[data-loupe-name]')).toHaveTextContent(
        'Hiring plan.jpg',
      )
    } finally {
      localStorage.removeItem('gallery.gridColumns')
    }
  },
}

export const TerminalOverlayFocus: Story = {
  render: () => {
    loadGalleryState({ tree: mockFolderTree })
    return (
      <StoryWrapper pack="terminal" mode="dark">
        <div style="padding: 20px;">
          <ImageGrid />
        </div>
      </StoryWrapper>
    )
  },
  play: async () => {
    const card = await I.see(loc.firstImageAppears)
    const overlay = card.querySelector(':scope > div:nth-of-type(2)')
    if (!(overlay instanceof HTMLElement)) {
      throw new Error('Expected grid overlay')
    }
    await expect(getComputedStyle(overlay).opacity).toBe('0')
    card.focus()
    await waitForFrame()
    await expect(card.matches(':focus-within')).toBe(true)
    await expect(
      getComputedStyle(card).getPropertyValue('--overlay-opacity').trim(),
    ).toBe('1')
    await expect(getComputedStyle(overlay).opacity).toBe('1')
    const select = await I.see((canvas) =>
      canvas.findByRole('checkbox', { name: 'Select photo1.jpg' }),
    )
    select.focus()
    await waitForFrame()
    await expect(card.matches(':focus-within')).toBe(true)
    await expect(getComputedStyle(overlay).opacity).toBe('1')
  },
}

let galleryFrame: ReturnType<typeof top>
export const VirtualScrolling: Story = {
  render: () => {
    galleryFrame = top()
    const images = Array.from({ length: 403 }, (_, index) =>
      createMockImage({ name: `photo-${String(index).padStart(3, '0')}.png` }),
    )
    loadGalleryState({
      tree: {
        ...mockFolderTree,
        images,
        children: [],
        imageCount: images.length,
      },
    })
    gridColumns.set(4)
    return (
      <StoryWrapper>
        <div
          data-scrollport
          style="width: 720px; height: 360px; overflow: auto; padding: 20px;"
        >
          <ImageGrid />
        </div>
      </StoryWrapper>
    )
  },
  play: async ({ canvasElement }) => {
    const settle = async () => {
      for (let frame = 0; frame < 4; frame++) await waitForFrame()
    }
    const outer = canvasElement.querySelector<HTMLElement>('[data-scrollport]')!
    const cards = () => outer.querySelectorAll('[data-selected]')
    const first = '[aria-label="Open photo-000.png"]'
    const last = '[aria-label="Open photo-402.png"]'
    for (const mode of ['grid', 'list', 'table'] as const) {
      galleryFrame.run(() => viewMode.set(mode))
      await settle()
      const port =
        mode === 'table' ? outer.querySelector('table')!.parentElement! : outer
      await expect(outer.querySelector(first)).toBeTruthy()
      await expect(cards().length).toBeLessThan(60)
      if (mode === 'grid') {
        galleryFrame.run(() => gridColumns.set(5))
        await settle()
        await expect(cards().length % 5).toBe(0)
      }
      const height = port.scrollHeight
      port.scrollTop = height / 2
      await settle()
      await expect(outer.querySelector(first)).toBeNull()
      await expect(
        outer.querySelector('[aria-label="Open photo-201.png"]'),
      ).toBeTruthy()
      if (mode === 'grid') {
        const top = () => outer.getBoundingClientRect().top + 20
        const anchor = Array.from(cards()).find(
          (card) => card.getBoundingClientRect().bottom > top(),
        )!
        const label = anchor.getAttribute('aria-label')
        const position = anchor.getBoundingClientRect().top - top()
        for (const [width, count] of [
          [640, 5],
          [640, 4],
          [560, 3],
          [720, 5],
          [560, 0],
          [760, 0],
          [720, 5],
        ] as const) {
          galleryFrame.run(() => gridColumns.set(count))
          if (count === 0 && width === 760) {
            // Drag through the auto-fill breakpoint without waiting for idle.
            for (const step of [580, 620, 660, 700, 740]) {
              outer.style.width = `${step}px`
              await waitForFrame()
              const active = outer.querySelector(`[aria-label="${label}"]`)
              await expect(
                Math.abs(
                  active!.getBoundingClientRect().top - top() - position,
                ),
              ).toBeLessThan(2)
            }
          }
          outer.style.width = `${width}px`
          await settle()
          const item = outer.querySelector(`[aria-label="${label}"]`)
          await expect(item).toBeTruthy()
          await expect(
            Math.abs(item!.getBoundingClientRect().top - top() - position),
          ).toBeLessThan(2)
        }
      }
      port.scrollTop = height
      await settle()
      await expect(outer.querySelector(first)).toBeNull()
      await expect(outer.querySelector(last)).toBeTruthy()
      await expect(Math.abs(port.scrollHeight - height)).toBeLessThan(3)
      await expect(
        galleryFrame.run(() => visibleImages()[0]!.previewLoadPriority()),
      ).toBe('off')
      await expect(
        galleryFrame.run(() => visibleImages().at(-1)!.previewLoadPriority()),
      ).toBe('high')
      galleryFrame.run(() => searchQuery.set('photo-000'))
      await settle()
      await expect(cards().length).toBe(1)
      await expect(outer.querySelector(first)).toBeTruthy()
      galleryFrame.run(() => searchQuery.set(''))
      await settle()
    }
  },
}
