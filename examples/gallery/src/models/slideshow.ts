import {
  atom,
  computed,
  effect,
  onEvent,
  reatomMediaQuery,
  reatomTimer,
  withConnectHook,
  withLocalStorage,
  wrap,
} from '@reatom/core'

import { navigateLightbox } from './lightboxNavigation'
import { lightboxSession } from './lightboxSession'

export const slideshowPlaying = computed(
  () => lightboxSession()?.playing() ?? false,
  'slideshow.playing',
)
export const slideshowInterval = atom(3000, 'slideshowInterval').extend(
  withLocalStorage('gallery.slideshowInterval'),
)

const prefersReducedMotion = reatomMediaQuery(
  '(prefers-reduced-motion: reduce)',
)
const slide = reatomTimer({ interval: 50, name: 'slideshow._slide' })

export const slideshowProgressPercent = computed(
  () => slide.progress() * 100,
  'slideshow._progressPercent',
).extend(
  withConnectHook(() => {
    onEvent(document, 'visibilitychange', () => {
      if (document.hidden) lightboxSession()?.playing.setFalse()
    })
    effect(async () => {
      if (!slideshowPlaying()) return
      if (!prefersReducedMotion()) {
        const interval = slideshowInterval()
        do {
          await wrap(slide.start(interval))
        } while (navigateLightbox(1))
      }
      lightboxSession()?.playing.setFalse()
    }, 'slideshow._autoAdvance')
  }),
)
