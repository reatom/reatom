import { button, role, type StoryContext } from 'kahraman'
import { expect, waitFor } from 'storybook/test'

import { buildFixtureFolderTree } from '../__fixtures__/fixtureLoader'
import { createGalleryActor } from './actor'

/** Three real files fit without scrolling. green.png is smaller than apng.png. */
export function controlGallery() {
  const tree = buildFixtureFolderTree('tier-a', 'web')
  const photos = buildFixtureFolderTree('tier-a', 'exif')
  const images = [...tree.images, ...photos.images].filter(({ name }) =>
    ['apng.png', 'green.png', 'Landscape_1.jpg'].includes(name),
  )
  return { ...tree, name: 'Gallery', images, imageCount: images.length }
}

export function nestedGallery() {
  const tree = controlGallery()
  const images = tree.images.filter((image) => image.name === 'Landscape_1.jpg')
  return {
    ...tree,
    images: tree.images.filter((image) => image.name !== 'Landscape_1.jpg'),
    children: [
      {
        ...tree,
        name: 'subfolder',
        path: 'subfolder',
        images: images.map((image) => ({
          ...image,
          path: 'subfolder',
          relativePath: 'subfolder/' + image.name,
        })),
        imageCount: images.length,
      },
    ],
  }
}

const gallery = role('main')
const file = (name: string) => button(`Open ${name}`).within(gallery)
const filters = role('dialog', 'Filters')
const details = role('dialog', 'Image details')
const path = role('navigation', 'Folder path')
const view = (mode: string) =>
  button(`${mode} view`).within(role('group', 'View mode'))
const sort = (field: string) => button(field).within(role('group', 'Sort by'))

export function createControlsActor(context: StoryContext) {
  return createGalleryActor(context).extend((I) => ({
    async seeFilesInOrder(...names: string[]) {
      const cards = await I.resolveLocator(
        button(/^Open /)
          .within(gallery)
          .all()
          .wait(),
      )
      if (!Array.isArray(cards)) throw new Error('Expected gallery cards')
      await expect(
        cards.map((card) => card.getAttribute('aria-label')),
      ).toEqual(names.map((name) => `Open ${name}`))
      for (const card of cards) await expect(card).toBeVisible()
    },
    async seeFolderPath(expected: string) {
      const nav = await I.see(path.wait())
      await expect(nav.innerText.replace(/\s*\/\s*/g, '/').trim()).toBe(
        expected,
      )
    },
    async followBreadcrumb(name: string) {
      await I.click(button(name).within(path))
    },
    async seeSortField(field: string) {
      await I.seeAttribute(sort(field), 'aria-pressed', 'true')
    },
    async sortBy(field: string) {
      await I.click(sort(field))
    },
    async seeSortOrder(order: 'ascending' | 'descending') {
      await I.see(button(`Sort ${order}`))
    },
    async reverseSortOrder() {
      await I.click(button(/^Sort (ascending|descending)$/))
    },
    async openFilters() {
      await I.click(button('Filters'))
    },
    async seeFilenameSearch(query: string) {
      await I.see(role('heading', 'Filters').within(filters.wait()))
      await I.seeInField(
        role('searchbox', 'Search by filename').within(filters),
        query,
      )
    },
    async seeTypeChoice(choice: string) {
      await I.seeAttribute(
        button(choice).within(filters),
        'aria-pressed',
        'true',
      )
    },
    async toggleFileType(type: string) {
      await I.click(role('checkbox', type).within(filters))
    },
    async seeCheckedType(type: string) {
      await I.seeAttribute(
        role('checkbox', type).within(filters),
        'aria-checked',
        'true',
      )
    },
    async closeFilters() {
      await I.click(button('Close filters').within(filters))
      await I.waitExit(filters)
    },
    async seeOpenFolderControl() {
      await I.see(button('Open'))
    },
    async seeResetControl() {
      await I.see(button('Reset'))
    },
    async seeImageSearch() {
      await I.see(role('searchbox', 'Search images'))
    },
    async resetOpenedFolder() {
      await I.click(button('Reset'))
    },
    async seeEmptyGallery() {
      await I.see(
        button('Open Folder').within(
          role('region', 'Your images, polished fast').wait(),
        ),
      )
      await I.dontSee(button('Reset'))
      await I.dontSee(button(/^Open (?!Folder$)/).within(gallery))
    },
    async switchView(mode: string) {
      await I.click(view(mode))
    },
    async seeActiveView(mode: string) {
      await I.seeAttribute(view(mode), 'aria-pressed', 'true')
    },
    async seeListRows(first: string, second: string) {
      const a = (await I.see(file(first))).getBoundingClientRect()
      const b = (await I.see(file(second))).getBoundingClientRect()
      await expect(b.top).toBeGreaterThanOrEqual(a.bottom)
      await expect(b.left).toBe(a.left)
      await expect(a.width).toBeGreaterThan(a.height)
    },
    async selectFile(name: string) {
      await I.click(role('checkbox', `Select ${name}`).within(gallery))
    },
    async seeSelectedFile(name: string) {
      await I.seeAttribute(
        role('checkbox', `Deselect ${name}`).within(gallery),
        'aria-checked',
        'true',
      )
    },
    async seeNoSelection() {
      await I.see(button('Select all'))
      await I.dontSee(button('Clear selection'))
      await I.dontSee(role('checkbox', /^Deselect /).within(gallery))
    },
    async openPreview(name: string) {
      // Pointer clicks pass through the photo button to its card.
      const photo = await I.see(file(name).wait())
      await context.userEvent.click(photo.parentElement!)
    },
    async showDetails(name: string) {
      await I.click(
        button(`Show details for ${name}`).within(
          role('dialog', `Image preview: ${name}`).wait(),
        ),
      )
    },
    async seeDetailsFor(name: string) {
      const panel = await I.see(details.wait())
      await expect(panel).toBeVisible()
      await expect(panel).toHaveTextContent(`Filename${name}`)
    },
    async scrollInsideFolderFrame() {
      const tree = await I.see(role('tree', 'Folders').wait())
      const frame = tree.parentElement!
      const bounds = tree.getBoundingClientRect()
      expect(bounds.right).toBeLessThan(frame.getBoundingClientRect().right)
      expect(bounds.top).toBeGreaterThan(frame.getBoundingClientRect().top)
      tree.scrollTop = tree.scrollHeight
      expect(tree.scrollTop).toBeGreaterThan(0)
      expect(frame.scrollTop).toBe(0)
    },
    async seePreviewBehindDetails(name: string) {
      const viewer = await I.see(role('dialog', `Image preview: ${name}`))
      const panel = await I.see(details)
      await waitFor(() => {
        const bounds = panel.getBoundingClientRect()
        expect(viewer.getBoundingClientRect().right).toBeLessThanOrEqual(
          bounds.left,
        )
        expect(
          document.elementFromPoint(bounds.left + 10, bounds.top / 2),
        ).toBe(viewer)
      })
    },
    async seeDetailsClosed() {
      await I.dontSee(details)
    },
  }))
}
