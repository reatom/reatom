import { action, atom, computed, onEvent, withAsync, wrap } from '@reatom/core'

import { message, openFolder, stop } from './model'

declare global {
  interface Window {
    documentPictureInPicture?: {
      requestWindow(options: { width: number; height: number }): Promise<Window>
    }
  }
}

export const playerWindow = atom<Window>(window, 'playerWindow')
export const inPicture = computed(() => playerWindow() !== window, 'inPicture')

export function closePicture() {
  if (inPicture()) playerWindow().close()
}

export function closePage() {
  if (inPicture()) return closePicture()
  openFolder.abort()
  stop()
  window.close()
  // Browsers can refuse close() on a tab opened by the user.
  if (!window.closed)
    message.set('Playback stopped. Close this tab in your browser.')
}

export const togglePicture = action(async (player: HTMLElement) => {
  if (inPicture()) return closePicture()
  const parent = player.parentElement
  const next = player.nextSibling
  if (!parent) return
  const controller = window.documentPictureInPicture
  let popup: Window | null
  try {
    popup = controller
      ? await wrap(controller.requestWindow({ width: 480, height: 642 }))
      : window.open('', '_blank', 'popup,width=480,height=642')
  } catch {
    popup = null
  }
  if (!popup) {
    message.set('Could not open a player window. Check browser permissions.')
    return
  }
  onEvent(
    popup,
    'pagehide',
    () => {
      parent.insertBefore(player, next)
      playerWindow.set(window)
    },
    { once: true },
  )
  for (const style of document.querySelectorAll(
    'style, link[rel="stylesheet"]',
  )) {
    popup.document.head.append(style.cloneNode(true))
  }
  popup.document.title = document.title
  popup.document.body.append(player)
  playerWindow.set(popup)
}, 'togglePicture').extend(withAsync())

export const toggleFullscreen = action(async () => {
  if (inPicture()) closePicture()
  else if (document.fullscreenElement) await wrap(document.exitFullscreen())
  else await wrap(document.documentElement.requestFullscreen())
}, 'toggleFullscreen').extend(withAsync())
