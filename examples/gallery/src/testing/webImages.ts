import { buildFixtureFolderTree } from '../__fixtures__/fixtureLoader'
import { loadGalleryState } from '../shared/testSetup'

/** The unrelated PNG exposes a lost search even if the type filter works. */
export function loadWebImages() {
  const tree = buildFixtureFolderTree('tier-a', 'web')
  if (!tree.images.some((image) => image.name === 'transparent.png')) {
    throw new Error('Expected transparent.png in the search fixture')
  }
  loadGalleryState({ tree })
}
