import {
  atom,
  computed,
  effect,
  peek,
  reatomListVirtual,
  wrap,
} from '@reatom/core'

import { yieldToBrowser } from '../yieldToBrowser'
import { visibleImages } from './collection'
import { activeGalleryScope } from './galleryScope'

// One dense row can already contain 30 cards. Keep incremental scrolling
// synchronous, but skip transient ranges that would mount several rows at once.
const SYNC_CARD_LIMIT = 32

export function reatomImageWindow(table = false) {
  const columns = atom(1, 'imageWindow.columns')
  const pitch = atom(table ? 60 : 100, 'imageWindow.pitch')
  const virtual = reatomListVirtual(
    visibleImages,
    { itemSize: pitch, columns, overscan: 4 },
    'imageWindow.virtual',
  )

  // A native scroll always updates the virtual anchor. Commit cards, spacers
  // and thumbnail demand together so the sticky grid can cover a pending jump.
  const layout = computed(
    () => ({
      source: visibleImages(),
      columns: columns(),
      pitch: pitch(),
      viewport: virtual.viewportSize(),
    }),
    'imageWindow.layout',
  )
  const requested = computed(
    () => ({
      layout: layout(),
      view: virtual(),
      padding: virtual.padding(),
      inset: virtual.stickyInset(),
    }),
    'imageWindow.requested',
  )
  const rendered = atom(() => peek(requested), 'imageWindow.rendered')
  const rows = computed(() => rendered().view, 'imageWindow.rows').extend(
    () => ({
      items: computed(() => rendered().view.items, 'imageWindow.items'),
    }),
  )
  const offset = () => rows().offset
  const padding = () => rendered().padding
  const stickyInset = () => rendered().inset

  function bind(container: HTMLElement, scroller: HTMLElement) {
    const measure = wrap(() => {
      const style = getComputedStyle(container)
      // Themes can override auto-fill, gaps and caption heights in CSS.
      const gap = parseFloat(style.rowGap) || 0
      const height = table
        ? container.querySelector('tr[data-selected]')?.getBoundingClientRect()
            .height
        : parseFloat(style.gridTemplateRows)
      if (!table) columns.set(style.gridTemplateColumns.split(' ').length)
      if (height) pitch.set(height + gap)
      const viewport = getComputedStyle(scroller)
      const inset = table
        ? container.querySelector('thead')!.getBoundingClientRect().height
        : parseFloat(viewport.paddingTop) +
          parseFloat(viewport.paddingBottom) -
          gap
      virtual.viewportSize.set(Math.max(1, scroller.clientHeight - inset))
    })
    const observer = new ResizeObserver(measure)
    observer.observe(scroller)
    observer.observe(container)
    measure()
    virtual.scrollTo(scroller.scrollTop)
    const unbind = virtual.bindScroller(scroller, { observeViewport: false })
    let previous = peek(rendered)
    const render = effect(async () => {
      const next = requested()
      const last = previous
      previous = next
      // Compare successive requests so a slowdown catches up even before
      // the gesture ends. Resizes, sorting and filtering always commit now.
      if (!table && last.layout === next.layout) {
        const start = next.view.offset - last.view.offset
        const end = start + next.view.items.length - last.view.items.length
        const changed = Math.max(Math.abs(start), Math.abs(end))
        if (Math.min(changed, next.view.items.length) > SYNC_CARD_LIMIT) {
          // A scroll event can arrive just before rAF. Let another scroll
          // cancel this effect before connecting a screenful of decoders.
          await wrap(yieldToBrowser())
          await wrap(yieldToBrowser())
        }
      }
      rendered.set(next)
    }, 'imageWindow.render')
    const demand = effect(() => {
      const { offset: start, items } = rows()
      activeGalleryScope()?.previewRange.set({
        start,
        end: start + items.length,
      })
    }, 'imageWindow.previews')
    return () => {
      observer.disconnect()
      render.unsubscribe()
      demand.unsubscribe()
      unbind()
    }
  }

  return { rows, offset, padding, stickyInset, bind }
}
