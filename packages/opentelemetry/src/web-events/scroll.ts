import { ignored, targetOf, type Collector, type Track } from './dom.ts'

export interface WebScrollOptions {
  thresholds?: readonly number[]
  /** Minimum interval between document geometry reads during scrolling. */
  throttleMs?: number
}

export const installScroll = (
  _track: Track,
  options: WebScrollOptions,
): Collector => {
  const thresholds = [...new Set(options.thresholds ?? [25, 50, 75, 90, 100])]
    .filter((n) => n > 0 && n <= 100)
    .sort((a, b) => a - b)
  const times: number[] = []
  const start = performance.now()
  const page = document.scrollingElement ?? document.documentElement
  let max = 0
  let extent = 0
  let measured = -Infinity
  let intent = false
  let pending = false
  const arm = (event: Event) => {
    if (
      event instanceof KeyboardEvent &&
      !/^( |ArrowDown|ArrowUp|PageUp|PageDown|Home|End)$/.test(event.key)
    )
      return
    intent = !ignored(targetOf(event) as Element, 'scroll', event.type)
  }
  const sample = (force: boolean) => {
    const now = performance.now()
    if (force || now - measured >= (options.throttleMs ?? 200)) {
      extent = page.scrollHeight - page.clientHeight
      measured = now
    }
    if (!pending || extent <= 0) return
    const depth = Math.min(100, Math.floor((100 * page.scrollTop) / extent))
    if (depth <= max) return
    max = depth
    while (
      times.length < thresholds.length &&
      thresholds[times.length]! <= max
    ) {
      times.push(Math.round(now - start))
    }
  }
  // Browser history restoration can dispatch scroll and scrollend before input.
  const scroll = () => {
    if (!intent) return
    pending = true
    sample(false)
  }
  const finish = () => {
    sample(true)
    pending = false
  }
  const events = ['wheel', 'touchmove', 'pointerdown', 'keydown']
  for (const event of events)
    window.addEventListener(event, arm, { capture: true, passive: true })
  window.addEventListener('scroll', scroll, { passive: true })
  window.addEventListener('scrollend', finish)
  return {
    engagement(attrs) {
      finish()
      attrs['app.engagement.scrollable'] = extent > 0
      attrs['app.engagement.scroll_max_pct'] = max
      attrs['app.engagement.scroll_thresholds'] = thresholds.slice(
        0,
        times.length,
      )
      attrs['app.engagement.scroll_threshold_ms'] = times.slice()
    },
    dispose() {
      for (const event of events) window.removeEventListener(event, arm, true)
      window.removeEventListener('scroll', scroll)
      window.removeEventListener('scrollend', finish)
    },
  }
}
