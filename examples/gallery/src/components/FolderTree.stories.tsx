import type { Meta, StoryObj } from '@storybook/html'

import { expect, userEvent, waitFor, within } from 'storybook/test'

import { mockEmptyFolder, mockFolderTree } from '../__fixtures__/mockData'
import { Button } from '../design-system'
import { folderTree, folderTreeSidebarVisible } from '../model'
import { bindGalleryRoute } from '../models/folderRoute'
import { StoryWrapper } from '../shared/StoryWrapper'
import { loadGalleryState } from '../shared/testSetup'
import { createFolderActor } from '../testing/controlsFolders'
import { Toolbar } from './Toolbar'
import { BreadcrumbNav } from './BreadcrumbNav'
import { FolderTree } from './FolderTree'

function renderTree(tree = mockFolderTree) {
  loadGalleryState({ tree })
  folderTreeSidebarVisible.setTrue()
  return (
    <StoryWrapper pack="paper" mode="light">
      <div ref={() => bindGalleryRoute()} css="display: contents;">
        <FolderTree />
      </div>
    </StoryWrapper>
  )
}

export default {
  title: 'Components/FolderTree',
  render: () => renderTree(),
} satisfies Meta

export const WithNestedFolders: StoryObj = {
  name: 'The tree shows image counts for the root and its child',
  play: async (context) => {
    const I = createFolderActor(context)
    await I.seeFolder('Gallery, 6 images')
    await I.seeFolder('subfolder, 2 images')
    await I.selectFolder('subfolder, 2 images')
  },
}

export const NestedFilmFolders: StoryObj = {
  name: 'Nested film folders keep even indents and single-line names',
  render: () => {
    const roll = {
      ...mockEmptyFolder,
      name: '20250122 CyberPunk800T',
      path: '2025/20250122 CyberPunk800T',
      imageCount: 36,
    }
    const year = {
      ...mockEmptyFolder,
      name: '2025',
      path: '2025',
      children: [roll],
      imageCount: 2524,
    }
    return renderTree({
      ...mockEmptyFolder,
      name: 'film',
      children: [year],
      imageCount: 6896,
    })
  },
  play: async (context) => {
    const I = createFolderActor(context)
    await I.seeEvenFolderRows(
      'film, 6896 images',
      '2025, 2524 images',
      '20250122 CyberPunk800T, 36 images',
    )
  },
}

export const SingleFolder: StoryObj = {
  name: 'An empty folder still appears in the tree',
  render: () => renderTree(mockEmptyFolder),
  play: async (context) => {
    const I = createFolderActor(context)
    await I.seeEmptyFolder('EmptyFolder')
  },
}

export const ExpandCollapse: StoryObj = {
  name: 'Collapsing Gallery hides its child until expanded again',
  play: async (context) => {
    const I = createFolderActor(context)
    const child = await I.seeFolder('subfolder, 2 images')
    await I.collapseFolder('Gallery')
    await expect(child).not.toBeInTheDocument()
    await I.dontSeeFolder('subfolder')
    await I.expandFolder('Gallery')
    await I.seeFolder('subfolder, 2 images')
  },
}

export const TogglePositionFollowsSidebarWidth: StoryObj = {
  name: 'The toggle follows the sidebar edge when hidden',
  play: async (context) => {
    const I = createFolderActor(context)
    await I.seeToggleBesideSidebar(8)
    await I.hideFolderTree()
    await I.seeToggleAtLeftEdge(8)
  },
}

export const ProgressiveRootDiscovery: StoryObj = {
  name: 'Newly discovered folders appear under the expanded root',
  render: () => {
    let published = false
    loadGalleryState({
      tree: {
        ...mockFolderTree,
        loaded: false,
        images: [],
        children: [],
        imageCount: 0,
      },
    })
    return (
      <StoryWrapper pack="paper" mode="light">
        <Button
          label="Publish folder names"
          onClick={() => {
            folderTree.set({
              ...mockFolderTree,
              images: [],
              children: mockFolderTree.children.map((child) => ({
                ...child,
                loaded: published,
                images: [],
              })),
            })
            published = true
          }}
        />
        <FolderTree />
      </StoryWrapper>
    )
  },
  play: async (context) => {
    const I = createFolderActor(context)
    const root = await I.seeFolder('Gallery, not loaded')
    await I.dontSeeFolder('subfolder')
    await I.publishFolderNames()
    await I.seeExpandedFolder('Gallery')
    await expect(await I.seeFolder('Gallery, 6 images')).toBe(root)
    const child = await I.seeFolder('subfolder, not loaded')
    await I.publishFolderNames()
    await expect(await I.seeFolder('subfolder, 2 images')).toBe(child)
  },
}

export const ScanKeepsNavigation: StoryObj = {
  name: 'Count changes preserve breadcrumb and reset buttons',
  render: () => {
    loadGalleryState({
      tree: mockFolderTree,
      currentFolderNode: mockFolderTree.children[0],
    })
    return (
      <StoryWrapper>
        <Toolbar />
        <BreadcrumbNav />
        <Button
          label="Update count"
          onClick={() =>
            folderTree.set(
              (tree) => tree && { ...tree, imageCount: tree.imageCount + 1 },
            )
          }
        />
      </StoryWrapper>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const reset = canvas.getByRole('button', { name: 'Reset' })
    const parent = canvas.getByRole('button', { name: 'Gallery' })
    await userEvent.click(canvas.getByRole('button', { name: 'Update count' }))
    await expect(reset).toBeInTheDocument()
    await expect(parent).toBeInTheDocument()
  },
}

export const RestoredSelection: StoryObj = {
  name: 'A restored folder is visible in a long nested sidebar',
  render: () => {
    const target = {
      ...mockEmptyFolder,
      name: '20260511',
      path: 'yadisk/digital photo/20260511',
    }
    const photos = {
      ...mockEmptyFolder,
      name: 'digital photo',
      path: 'yadisk/digital photo',
      children: [target],
    }
    const disk = {
      ...mockEmptyFolder,
      name: 'yadisk',
      path: 'yadisk',
      children: [photos],
    }
    const siblings = Array.from({ length: 20 }, (_, i) => ({
      ...mockEmptyFolder,
      name: String(i),
      path: String(i),
    }))
    loadGalleryState({
      tree: { ...mockEmptyFolder, children: [...siblings, disk] },
      currentFolderNode: target,
    })
    folderTreeSidebarVisible.setTrue()
    return (
      <StoryWrapper pack="polaroid" mode="dark">
        <div css="height:320px;">
          <FolderTree />
        </div>
      </StoryWrapper>
    )
  },
  play: async ({ canvasElement }) => {
    const item = await within(canvasElement).findByRole('treeitem', {
      name: /^20260511,/,
      selected: true,
    })
    const sidebar = canvasElement.querySelector('#gallery-folder-sidebar')!
    await waitFor(() => {
      const row = item.getBoundingClientRect()
      const bounds = sidebar.getBoundingClientRect()
      expect(row.top).toBeGreaterThanOrEqual(bounds.top - 1)
      expect(row.bottom).toBeLessThanOrEqual(bounds.bottom + 1)
    })
  },
}
