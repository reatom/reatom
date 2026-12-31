import type { Meta, StoryObj } from '@storybook/html'
import { button, role, text } from 'kahraman'
import { expect } from 'storybook/test'

import { buildFixtureFolderTree } from '../__fixtures__/fixtureLoader'
import { App } from '../App'
import { noEdits } from '../image-engine/edits'
import { currentImages } from '../model'
import { loadGalleryState } from '../shared/testSetup'
import { createEditingActor } from '../testing/editing'

const renderFolder = (folder: string) => () => {
  loadGalleryState({ tree: buildFixtureFolderTree('tier-a', folder) })
  return <App />
}

export default {
  title: 'Integration/Photo editing',
  render: renderFolder('exif'),
} satisfies Meta

export const ChangeLight: StoryObj = {
  name: 'Editing changes the picture, its thumbnail and the undo steps',
  play: async (context) => {
    const I = createEditingActor(context)
    await I.openPhoto('Landscape_6.jpg')
    await I.openEditor('Landscape_6.jpg')
    await I.rememberPicture()
    await I.drag('Exposure', 60)
    await I.drag('Saturation', -100)
    await I.seePictureChanged()
    await I.seeThumbnailLikePicture('Landscape_6.jpg')

    await I.click(button('Undo'))
    await I.seeSlider('Saturation', 0)
    await I.seeSlider('Exposure', 60)
    await I.click(button('Undo'))
    await I.seePictureAsRemembered()
    await I.seeDisabled(button('Undo'))
    await I.click(button('Redo'))
    await I.seeSlider('Exposure', 60)
    await I.resetEdits()
    await I.seePictureAsRemembered()
  },
}

export const Fullscreen: StoryObj = {
  name: 'The editor stays usable in fullscreen',
  play: async (context) => {
    const I = createEditingActor(context)
    await I.openPhoto('Landscape_1.jpg')
    await I.openEditor('Landscape_1.jpg')
    if (!import.meta.env.TEST) return
    await I.enterFullscreen()
    await I.see(button('Exit fullscreen').wait())
    await I.seeSliderOnTop('Exposure')
    await I.click(button('Close preview'))
    await I.seeNoFullscreen()
  },
}

export const KeyboardOnly: StoryObj = {
  name: 'The keyboard edits a photo without leaving it',
  play: async (context) => {
    const I = createEditingActor(context)
    await I.openPhoto('Landscape_1.jpg')
    if (!import.meta.env.TEST) return
    await I.pressKeys('e')
    await I.seeFocusedSlider('Exposure')
    await I.pressKeys('{ArrowRight}', '{ArrowRight}', '{ArrowRight}')
    await I.seeSlider('Exposure', 3)
    await I.seePreviewOf('Landscape_1.jpg')
    await I.pressKeys('{Control>}z{/Control}')
    await I.seeSlider('Exposure', 0)
    await I.pressKeys('{Escape}')
    await I.seePreviewOf('Landscape_1.jpg')
    await I.pressKeys('{ArrowRight}')
    await I.seePreviewOf('Landscape_2.jpg')
  },
}

export const DownloadMatches: StoryObj = {
  name: 'The downloaded file looks like the edited preview',
  play: async (context) => {
    const I = createEditingActor(context)
    await I.openPhoto('Landscape_6.jpg')
    await I.openEditor('Landscape_6.jpg')
    await I.drag('Exposure', 40)
    await I.drag('Shadows', 70)
    await I.drag('Highlights', -60)
    await I.drag('Temperature', 50)
    const { name, blob } = await I.download()
    await expect(name).toBe('Landscape_6-edited.jpg')
    const { width, height } = await createImageBitmap(blob)
    await expect([width, height]).toEqual([1800, 1200])
    await I.seeFileLikePicture(blob)
  },
}

export const CropAndTurn: StoryObj = {
  name: 'A crop and a turn reach the grid and the file',
  play: async (context) => {
    const I = createEditingActor(context)
    await I.openPhoto('Landscape_6.jpg')
    await I.openEditor('Landscape_6.jpg')
    await I.click(button('Crop'))
    await I.click(button('1:1'))
    await I.drag('Straighten', 10)
    await I.click(button('Rotate right'))
    await I.click(button('Light'))
    await I.seePictureRatio(1)
    await I.seeThumbnailLikePicture('Landscape_6.jpg')
    const { blob } = await I.download()
    const { width, height } = await createImageBitmap(blob)
    await expect(width).toBe(height)
    await expect(width).toBeGreaterThan(900)
    await I.seeFileLikePicture(blob)

    await I.click(button('Undo'))
    await I.click(button('Undo'))
    await I.click(button('Undo'))
    await I.seePictureRatio(1800 / 1200)
  },
}

export const CropWithKeyboard: StoryObj = {
  name: 'The crop frame keeps the focus while the thumbnail updates',
  play: async (context) => {
    const I = createEditingActor(context)
    await I.openPhoto('Landscape_6.jpg')
    await I.openEditor('Landscape_6.jpg')
    await I.click(button('Crop'))
    if (!import.meta.env.TEST) return
    await I.focusCropFrame()
    await I.pressKeys('{Shift>}{ArrowLeft}{ArrowLeft}{/Shift}')
    // The thumbnail follows after 200 ms and a decode.
    await new Promise((resolve) => setTimeout(resolve, 600))
    await I.pressKeys('{ArrowRight}')
    await I.seePreviewOf('Landscape_6.jpg')
    await I.seeCropFrameFocused()
  },
}

export const PasteToSelected: StoryObj = {
  name: 'Edits of one photo go to all selected photos',
  play: async (context) => {
    const I = createEditingActor(context)
    await I.openPhoto('Landscape_1.jpg')
    await I.openEditor('Landscape_1.jpg')
    await I.drag('Saturation', -100)
    await I.drag('Exposure', -40)
    await I.click(button('Copy edits').within(role('dialog', 'Edit photo')))
    await I.closePreview('Landscape_1.jpg')
    await I.rememberThumbnail('Landscape_2.jpg')
    await I.selectPhoto('Landscape_2.jpg')
    await I.selectPhoto('Landscape_3.jpg')
    await I.click(button('Paste edits'))
    await I.see(text('Pasted to 2').wait())
    await I.seeThumbnailChanged('Landscape_2.jpg')
    await I.click(button('Undo paste'))
    await I.seeThumbnailAsRemembered('Landscape_2.jpg')
  },
}

export const KeepsTransparency: StoryObj = {
  name: 'An edited PNG stays transparent',
  render: renderFolder('png'),
  play: async (context) => {
    const I = createEditingActor(context)
    await I.openPhoto('basn6a08.png')
    await I.openEditor('basn6a08.png')
    await I.drag('Exposure', 50)
    const { name, blob } = await I.download()
    await expect(name).toBe('basn6a08-edited.png')
    await I.seeFileLikePicture(blob)
    const canvas = new OffscreenCanvas(32, 32)
    const context2d = canvas.getContext('2d')!
    context2d.drawImage(await createImageBitmap(blob), 0, 0)
    // The fixture fades from transparent on the left to opaque on the right.
    const alpha = (x: number) => context2d.getImageData(x, 16, 1, 1).data[3]!
    await expect(alpha(1)).toBeLessThan(20)
    await expect(alpha(30)).toBeGreaterThan(235)
  },
}

export const ReplacedFile: StoryObj = {
  name: 'An animated file ignores the recipe of the file that it replaced',
  render() {
    loadGalleryState({ tree: buildFixtureFolderTree('tier-a', 'web') })
    for (const photo of currentImages())
      if (photo.source.name === 'apng.png')
        photo.edits.set({ ...noEdits, exposure: 100 })
    return <App />
  },
  play: async (context) => {
    const I = createEditingActor(context)
    await I.openPhoto('apng.png')
    await I.seePreviewOf('apng.png')
    await I.seeMovingPicture('apng.png')
    const { name } = await I.download()
    await expect(name).toBe('apng.png')
  },
}

export const AnimatedNotOffered: StoryObj = {
  name: 'An animated file cannot be edited',
  render: renderFolder('gif'),
  play: async (context) => {
    const I = createEditingActor(context)
    await I.openPhoto('clock.gif')
    await I.seePreviewOf('clock.gif')
    await I.seeDisabled(button('Edit photo'))
  },
}

export const FilmAfterEditing: StoryObj = {
  name: 'Film export follows the edits when the editor reopens',
  play: async (context) => {
    const I = createEditingActor(context)
    const file = 'Landscape_1.jpg'
    await I.openPhoto(file)
    const filmBrightness = async (exposure: number) => {
      await I.openEditor(file)
      await I.drag('Exposure', exposure)
      if (exposure < 0) {
        await I.click(button('Crop'))
        await I.click(button('1:1'))
        await I.click(button('Light'))
      }
      await I.click(button('Close editor'))
      await I.click(button('Portra 160').wait())
      await I.see(button('Download film image').wait())
      const { name, blob } = await I.download('Download film image')
      await expect(name).toBe('Landscape_1-film.jpg')
      const bitmap = await createImageBitmap(blob)
      await expect([bitmap.width, bitmap.height]).toEqual([1200, 1200])
      const pixel = new OffscreenCanvas(1, 1).getContext('2d')!
      pixel.imageSmoothingQuality = 'high'
      pixel.drawImage(bitmap, 0, 0, 1, 1)
      bitmap.close()
      return pixel.getImageData(0, 0, 1, 1).data[1]!
    }
    const dark = await filmBrightness(-100)
    await expect(await filmBrightness(100)).toBeGreaterThan(dark + 30)
  },
}
