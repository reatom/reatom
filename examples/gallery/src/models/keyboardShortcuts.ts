import { action, effect, onEvent } from '@reatom/core'

import { isNativeActivationTarget } from '../a11y'
import { clearSelection, selectAllImages, selectedImages } from './collection'
import { toggleEditor } from './editor'
import {
  leaveLightboxLayer,
  lightboxImage,
  lightboxOpen,
  navigateLightbox,
} from './lightbox'
import { lightboxSession } from './lightboxSession'
import { editorOpen } from './lightboxState'
import { hideLoupe, loupeOpen } from './loupe'
import { filterPanelOpen, settingsPanelOpen } from './panels'
import { canUndoPaste, copyEdits, pasteEdits, undoPaste } from './pasteEdits'
import { cycleThemePack, toggleResolvedThemeMode } from './preferences'
import {
  cycleGridColumnPreset,
  decreaseGridColumns,
  decreaseImagePreviewSize,
  increaseGridColumns,
  increaseImagePreviewSize,
  viewMode,
} from './view'

export const toggleFavoriteOnSelectedImages = action(() => {
  const selected = selectedImages()
  const shouldFavorite = !selected.every((model) => model.favorite())
  for (const model of selected) model.favorite.set(shouldFavorite)
}, 'keyboardShortcuts.toggleFavoriteOnSelected')

export const handleKeyboardShortcut = action((event: KeyboardEvent) => {
  const tagName =
    event.target instanceof HTMLElement ? event.target.tagName : undefined
  const isInputFocused =
    tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT'

  const hasCommandModifier = event.ctrlKey || event.metaKey || event.altKey

  if (event.key === 'Escape') {
    if (lightboxOpen()) {
      leaveLightboxLayer()
      return
    }
    if (filterPanelOpen()) {
      filterPanelOpen.set(false)
      return
    }
    if (settingsPanelOpen()) {
      settingsPanelOpen.set(false)
      return
    }
    if (loupeOpen()) {
      hideLoupe({ immediate: true })
      return
    }
    return
  }

  if (editorOpen() && (event.ctrlKey || event.metaKey) && !event.altKey) {
    const key = event.key.toLowerCase()
    if (key === 'z' || key === 'y') {
      event.preventDefault()
      const history = lightboxImage()?.editHistory
      if (key === 'y' || event.shiftKey) history?.redo()
      else history?.undo()
      return
    }
  }

  if (lightboxOpen() && !hasCommandModifier) {
    if (event.key === 'e' || event.key === 'E') {
      toggleEditor()
      return
    }
    // The focus can be on a slider, which is an input too.
    if (event.key === 'c' || event.key === 'C') {
      copyEdits()
      return
    }
    if (event.key === 'v' || event.key === 'V') {
      pasteEdits().catch(() => {})
      return
    }
  }

  // Arrow keys inside a slider move the slider.
  if (lightboxOpen() && !hasCommandModifier && !isInputFocused) {
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      navigateLightbox(-1)
      return
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      navigateLightbox(1)
      return
    }
    if (event.key === ' ') {
      if (event.defaultPrevented || editorOpen()) return
      if (isNativeActivationTarget(event.target)) return
      event.preventDefault()
      lightboxSession()?.playing.toggle()
      return
    }
  }

  if (isInputFocused) return

  if (event.key === 'Delete' || event.key === 'Backspace') {
    clearSelection()
    return
  }

  if (
    (event.ctrlKey || event.metaKey) &&
    event.key === 'z' &&
    !lightboxOpen() &&
    canUndoPaste()
  ) {
    event.preventDefault()
    undoPaste()
    return
  }

  if ((event.ctrlKey || event.metaKey) && event.key === 'a') {
    event.preventDefault()
    selectAllImages()
    return
  }

  if (hasCommandModifier) return

  if (!lightboxOpen() && (event.key === '-' || event.key === '_')) {
    event.preventDefault()
    if (viewMode() === 'grid') {
      increaseGridColumns()
    } else {
      decreaseImagePreviewSize()
    }
    return
  }

  if (!lightboxOpen() && (event.key === '=' || event.key === '+')) {
    event.preventDefault()
    if (viewMode() === 'grid') {
      decreaseGridColumns()
    } else {
      increaseImagePreviewSize()
    }
    return
  }

  if (!lightboxOpen() && (event.key === 'f' || event.key === 'F')) {
    toggleFavoriteOnSelectedImages()
    return
  }

  if (event.key === 'g' || event.key === 'G') {
    cycleGridColumnPreset()
    return
  }

  if (event.key === 'c' || event.key === 'C') {
    copyEdits()
    return
  }

  if (event.key === 'v' || event.key === 'V') {
    pasteEdits().catch(() => {})
    return
  }

  if (event.key === 't' || event.key === 'T') {
    toggleResolvedThemeMode()
    return
  }

  if (event.key === 'p' || event.key === 'P') {
    cycleThemePack()
    return
  }
}, 'keyboardShortcuts.handleKeyDown')

export const bindKeyboardShortcutsListener = () => {
  const listener = effect(() => {
    onEvent(document, 'keydown', handleKeyboardShortcut)
  }, 'keyboardShortcuts.listener')

  return () => listener.unsubscribe()
}
