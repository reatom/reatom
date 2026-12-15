import type { Meta, StoryObj } from '@storybook/html'
import { button, role, type StoryContext } from 'kahraman'
import { expect } from 'storybook/test'

import { App } from './App'
import { createGalleryActor } from './testing/actor'
import { type Filters, narrowSearch, title } from './testing/narrowSearch'
import { loadWebImages } from './testing/webImages'

const grid = role('main')
const panel = role('dialog', 'Filters')
const recording = import.meta.env.VITE_RECORD_STORY === '1'

function createSearchActor(context: StoryContext) {
  return createGalleryActor(context).extend(
    (I) =>
      ({
        async searchFor(query) {
          // Give viewers a moment to see the folder before typing.
          if (recording)
            await new Promise((resolve) => setTimeout(resolve, 750))
          await I.fill(role('searchbox', 'Search images').wait(), query)
        },
        async toggleType(type) {
          await I.click(button(/^Filters\b/))
          await I.click(role('checkbox', type).within(panel.wait()))
          await I.click(button('Close filters').within(panel))
          await I.waitExit(panel)
        },
        async seeOnlyFiles(...names) {
          for (const name of names) {
            const file = await I.see(button(`Open ${name}`).within(grid).wait())
            await expect(file).toBeVisible()
          }
          await I.seeNumberOfElements(
            button(/^Open /)
              .within(grid)
              .all(),
            names.length,
          )
        },
      }) satisfies Filters,
  )
}

export default {
  title: 'Integration/Search',
  render: () => {
    loadWebImages()
    return <App />
  },
} satisfies Meta

export const ChangingFileTypesPreservesTheFilenameSearch: StoryObj = {
  name: title,
  play: (context) => narrowSearch(createSearchActor(context)),
}
