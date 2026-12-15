import {
  clearStack,
  context,
  createMemStorage,
  noop,
  urlAtom,
  withIndexedDb,
  withLocalStorage,
} from '@reatom/core'
import { mount } from '@reatom/jsx'
import type { Preview } from '@storybook/html'
import kahraman from 'kahraman/preview'

const preview: Preview = {
  ...kahraman,
  parameters: {
    layout: 'fullscreen',
    a11y: { test: 'todo' },
  },
  renderToCanvas({ storyFn, showMain }, canvas) {
    clearStack()
    return context.start(() => {
      // Keep navigation and saved preferences inside this canvas, even in Docs.
      withLocalStorage.storageAtom.set(
        createMemStorage({ name: 'galleryStory' }),
      )
      withIndexedDb.storageAtom.set(
        createMemStorage({ name: 'galleryFolders' }),
      )
      urlAtom.sync.set(() => noop)
      urlAtom.set(new URL('/', location.origin))

      const element = storyFn()
      if (!(element instanceof Element))
        throw new Error('Expected a Gallery element')
      const host = document.createElement('div')
      host.style.cssText = 'width: 100%; height: 100%;'
      canvas.replaceChildren(host)
      showMain()
      // mount observes its target's parent, so attach the host to this canvas first.
      const { unmount } = mount(host, element)
      return () => {
        unmount()
        host.remove()
      }
    })
  },
}

export default preview
