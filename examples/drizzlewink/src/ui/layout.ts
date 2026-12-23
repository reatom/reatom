import type { reatomApp } from '../model'

export type AppModel = ReturnType<typeof reatomApp>
type Screen = ReturnType<AppModel['screen']>
type Sides = readonly [left: number, top: number, right: number, bottom: number]

// Keep both queries equal to the queries in style.css.
const landscape = matchMedia('(orientation: landscape)')
const small = matchMedia('(max-height: 599px)')

/** Free space around the board in CSS pixels, without the safe areas. */
function sides(screen: Screen): Sides {
  if (screen === 'title') {
    if (landscape.matches) return [innerWidth * 0.46, 16, 24, 16]
    return small.matches ? [16, 164, 16, 124] : [16, 264, 16, 176]
  }
  // The finale clouds need the sky above Wink.
  if (landscape.matches) return [84, screen === 'finale' ? 78 : 12, 84, 12]
  return small.matches ? [12, 68, 12, 72] : [16, 96, 16, 120]
}

/** `probe` is an element with the safe areas as its padding. */
export function boardInsets(screen: Screen, probe: Element) {
  const [left, top, right, bottom] = sides(screen)
  const safe = getComputedStyle(probe)
  return {
    left: left + parseFloat(safe.paddingLeft),
    top: top + parseFloat(safe.paddingTop),
    right: right + parseFloat(safe.paddingRight),
    bottom: bottom + parseFloat(safe.paddingBottom),
  }
}
