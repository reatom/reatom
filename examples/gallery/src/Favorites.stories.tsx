import type { Meta, StoryObj } from '@storybook/html'
import { button, role, type StoryContext } from 'kahraman'

import { buildFixtureFolderTree } from './__fixtures__/fixtureLoader'
import { App } from './App'
import { loadGalleryState } from './shared/testSetup'
import { createGridActor } from './testing/grid'

export default {
  title: 'Integration/Favorites',
  render() {
    loadGalleryState({ tree: buildFixtureFolderTree('tier-a', 'exif') })
    return <App />
  },
} satisfies Meta

const card = (file: string) => button(`Open ${file}`)
const preview = (file: string) => role('dialog', `Image preview: ${file}`)
const add = (file: string) =>
  button(`Add ${file} to favorites`).options({ pressed: false })
const remove = (file: string) =>
  button(`Remove ${file} from favorites`).options({ pressed: true })

function favorites(context: StoryContext) {
  return createGridActor(context).extend((I) => ({
    addFavorite: (file: string) => I.click(add(file).within(card(file))),
    seeFavoriteInGrid: (file: string) => I.see(remove(file).within(card(file))),
    seeNotFavoriteInGrid: (file: string) => I.see(add(file).within(card(file))),
    seeFavoriteInPreview: (file: string) =>
      I.see(remove(file).within(preview(file))),
    removeFavoriteFromPreview: (file: string) =>
      I.click(remove(file).within(preview(file))),
  }))
}

export const RemoveFromPreview: StoryObj = {
  name: 'Removing a favorite in the preview updates its grid card',
  play: async (context) => {
    const I = favorites(context)
    await I.seeThumbnail('Landscape_2.jpg')
    await I.addFavorite('Landscape_2.jpg')
    await I.seeNoPreview()
    await I.seeFavoriteInGrid('Landscape_2.jpg')
    await I.seeNotFavoriteInGrid('Landscape_1.jpg')

    await I.openPhoto('Landscape_2.jpg')
    await I.seePreviewOf('Landscape_2.jpg')
    await I.seeFavoriteInPreview('Landscape_2.jpg')
    await I.removeFavoriteFromPreview('Landscape_2.jpg')
    await I.closePreview('Landscape_2.jpg')
    await I.seeNoPreview()
    await I.seeNotFavoriteInGrid('Landscape_2.jpg')
  },
}
