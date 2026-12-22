import { button, role, type StoryContext } from 'kahraman'
import { expect, waitFor } from 'storybook/test'

import { createGalleryActor } from './actor'

const tree = role('tree', 'Folders')
const folder = (name: string) => role('treeitem', name).within(tree)

export function createFolderActor(context: StoryContext) {
  return createGalleryActor(context).extend((I) => ({
    async seeFolder(name: string) {
      // Storybook can start play during the sidebar's opening fade.
      const item = await I.see(folder(name).wait())
      await waitFor(() => expect(item).toBeVisible())
      return item
    },
    async selectFolder(name: string) {
      // The selected row can gain a count before the click finishes.
      const target = folder(name)
      const item = await I.see(target.wait())
      await I.click(target)
      await waitFor(() => {
        expect(item).toBeInTheDocument()
        expect(item).toHaveAttribute('aria-selected', 'true')
      })
    },
    async seeEvenFolderRows(root: string, branch: string, leaf: string) {
      const label = async (name: string) => {
        const row = await I.see(folder(name).wait())
        return row.querySelector('[title]')!.getBoundingClientRect()
      }
      const parent = await label(root)
      const child = await label(branch)
      const last = await label(leaf)
      await expect(last.height).toBeCloseTo(parent.height)
      await expect(child.left).toBeGreaterThan(parent.left)
      await expect(last.left - child.left).toBeCloseTo(child.left - parent.left)
    },
    async seeEmptyFolder(name: string) {
      // The tree omits the count when there are no images.
      const item = await I.see(folder(`${name},`).wait())
      await waitFor(() => expect(item).toBeVisible())
    },
    async dontSeeFolder(name: string) {
      await I.dontSee(role('group', name).within(tree))
    },
    async collapseFolder(name: string) {
      await I.click(button(`Collapse ${name}`).within(tree))
    },
    async expandFolder(name: string) {
      await I.click(button(`Expand ${name}`).within(tree))
    },
    async seeExpandedFolder(name: string) {
      await I.see(button(`Collapse ${name}`).within(tree))
    },
    async hideFolderTree() {
      await I.click(button('Hide folder tree'))
    },
    async seeToggleBesideSidebar(inset: number) {
      const toggle = await I.see(button('Hide folder tree'))
      const sidebar = (await I.see(tree)).parentElement!
      await expect(
        toggle.getBoundingClientRect().left -
          sidebar.getBoundingClientRect().right,
      ).toBeCloseTo(inset)
    },
    async seeToggleAtLeftEdge(inset: number) {
      const toggle = await I.see(button('Show folder tree'))
      await expect(toggle.offsetLeft).toBe(inset)
    },
    async publishFolderNames() {
      await I.click(button('Publish folder names'))
    },
  }))
}
