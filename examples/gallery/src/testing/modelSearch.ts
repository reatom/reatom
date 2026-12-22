import { context, urlAtom } from '@reatom/core'
import { expect } from 'vitest'

import { visibleImages } from '../models/collection'
import { searchQuery, toggleFilterType } from '../models/filters'
import { resetGallerySession } from '../models/folderRoute'
import { narrowSearch } from './narrowSearch'
import { loadWebImages } from './webImages'

export async function runModelSearch() {
  const frame = context.start()
  try {
    frame.run(() => {
      urlAtom.set(new URL('http://localhost/'))
      loadWebImages()
    })
    await narrowSearch({
      searchFor(query) {
        frame.run(() => searchQuery.set(query))
      },
      toggleType(type) {
        frame.run(() => toggleFilterType(type.toLowerCase()))
      },
      seeOnlyFiles(...names) {
        const files = frame.run(() => visibleImages().map((i) => i.source.name))
        expect(files.toSorted()).toEqual(names.toSorted())
      },
    })
  } finally {
    frame.run(() => resetGallerySession())
  }
}
