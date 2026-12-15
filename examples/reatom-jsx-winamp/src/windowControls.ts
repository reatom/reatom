import { action, atom, onEvent, withAsync, wrap } from '@reatom/core'

declare global {
  interface Window {
    documentPictureInPicture?: {
      requestWindow(options: { width: number; height: number }): Promise<Window>
    }
  }
}

export const inPicture = atom(false, 'inPicture')
let picture: Window | null = null

export function closePicture() {
  picture?.close()
}

export const togglePicture = action(async (player: HTMLElement) => {
  const parent = player.parentElement
  const controller = window.documentPictureInPicture
  if (picture) return closePicture()
  if (!controller || !parent) return
  const popup = await wrap(
    controller.requestWindow({ width: 480, height: 565 }),
  )
  picture = popup
  inPicture.set(true)
  onEvent(
    popup,
    'pagehide',
    () => {
      parent.append(player)
      picture = null
      inPicture.set(false)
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
}, 'togglePicture').extend(withAsync())

export const toggleFullscreen = action(async () => {
  if (inPicture()) closePicture()
  else if (document.fullscreenElement) await wrap(document.exitFullscreen())
  else await wrap(document.documentElement.requestFullscreen())
}, 'toggleFullscreen').extend(withAsync())
