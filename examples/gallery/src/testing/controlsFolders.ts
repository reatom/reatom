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
