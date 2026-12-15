import { clearStack, context, urlAtom } from '@reatom/core'
import { expect, test } from 'vitest'

import { mockFolderTree } from './__fixtures__/mockData'
import { favoriteImages, favoritesCount } from './favorites'
import { currentImages, searchQuery, visibleImages } from './model'
import { loadGalleryState } from './shared/testSetup'

test.beforeEach(() => clearStack())

function openGallery() {
  urlAtom.set(new URL('http://localhost/'))
  loadGalleryState({ tree: mockFolderTree })
}

function toggleFavorite(file: string) {
  const photo = currentImages().find((item) => item.source.name === file)
  if (!photo) throw new Error(`Missing fixture ${file}`)
  photo.favorite.toggle()
}

function seeFavorites(...files: string[]) {
  expect(
    favoriteImages()
      .map((photo) => photo.name)
      .sort(),
  ).toEqual(files.toSorted())
  expect(favoritesCount()).toBe(files.length)
}

test('removing a favorite leaves the other one in the collection', () =>
  context.start(() => {
    openGallery()
    seeFavorites()
    toggleFavorite('photo1.jpg')
    seeFavorites('photo1.jpg')
    toggleFavorite('landscape.gif')
    seeFavorites('photo1.jpg', 'landscape.gif')
    toggleFavorite('photo1.jpg')
    seeFavorites('landscape.gif')
  }))

test('a filename search leaves favorites in the current folder intact', () =>
  context.start(() => {
    openGallery()
    toggleFavorite('photo1.jpg')
    toggleFavorite('landscape.gif')
    searchQuery.set('portrait')
    expect(visibleImages().map((photo) => photo.source.name)).toEqual([
      'portrait.webp',
    ])
    seeFavorites('photo1.jpg', 'landscape.gif')
  }))
