import { atom, effect, reatomVirtual, wrap } from '@reatom/core'

import { visibleImages } from './collection'
import { activeGalleryScope } from './galleryScope'

export function reatomImageWindow(table = false) {
  const columns = atom(1, 'imageWindow.columns')
  const pitch = atom(table ? 60 : 100, 'imageWindow.pitch')
  const rows = reatomVirtual(
    visibleImages,
    { itemSize: pitch, columns, overscan: 4 },
    'imageWindow.rows',
  )
  const offset = () => rows().offset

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
      rows.viewportSize.set(Math.max(1, scroller.clientHeight - inset))
    })
    const observer = new ResizeObserver(measure)
    observer.observe(scroller)
    observer.observe(container)
    measure()
    rows.scrollTo(scroller.scrollTop)
    const unbind = rows.bindScroller(scroller, { observeViewport: false })
    const demand = effect(() => {
      const { offset: start, items } = rows()
      activeGalleryScope()?.previewRange.set({
        start,
        end: start + items.length,
      })
    }, 'imageWindow.previews')
    return () => {
      observer.disconnect()
      demand.unsubscribe()
      unbind()
    }
  }

  return { reatomMap: rows.reatomMap, offset, padding: rows.padding, bind }
}
