import {
  label,
  ignored,
  selector as attrSelector,
  type Collector,
  type Track,
} from './dom.ts'

export interface WebImpressionsOptions {
  ratio?: number
  minVisibleMs?: number
}

export const installImpressions = (
  track: Track,
  options: WebImpressionsOptions,
): Collector => {
  if (typeof IntersectionObserver === 'undefined') return { dispose() {} }
  const ratio = Math.min(1, Math.max(0, options.ratio ?? 0.5))
  const timers = new Map<Element, ReturnType<typeof setTimeout>>()
  const seen = new WeakSet<Element>()
  const cancel = (node: Element) => {
    clearTimeout(timers.get(node))
    timers.delete(node)
  }
  let active = true
  const observer = new IntersectionObserver(
    (entries) => {
      if (!active || document.hidden) return
      for (const { target, isIntersecting, intersectionRatio } of entries) {
        if (!isIntersecting || intersectionRatio < ratio) cancel(target)
        else if (!timers.has(target) && !seen.has(target)) {
          timers.set(
            target,
            setTimeout(() => {
              timers.delete(target)
              const name = label(target, 'impression')
              if (
                name &&
                target.isConnected &&
                !document.hidden &&
                !ignored(target, 'impression')
              ) {
                seen.add(target)
                observer.unobserve(target)
                track('app.impression', { 'target.name': name })
              }
            }, options.minVisibleMs ?? 1000),
          )
        }
      }
    },
    { threshold: ratio },
  )
  const selector = attrSelector('impression')
  const observe = (node: Element) => {
    if (!seen.has(node) && !document.hidden) observer.observe(node)
  }
  const reset = () => {
    observer.disconnect()
    for (const node of timers.keys()) cancel(node)
    if (active && !document.hidden)
      document.querySelectorAll(selector).forEach(observe)
  }
  const mutations = new MutationObserver((records) => {
    for (const record of records) {
      record.removedNodes.forEach((node) => {
        if (!(node instanceof Element)) return
        const remove = (element: Element) => {
          cancel(element)
          observer.unobserve(element)
        }
        remove(node)
        node.querySelectorAll(selector).forEach(remove)
      })
      record.addedNodes.forEach((node) => {
        if (!(node instanceof Element)) return
        if (node.matches(selector)) observe(node)
        node.querySelectorAll(selector).forEach(observe)
      })
    }
  })
  mutations.observe(document, { childList: true, subtree: true })
  document.addEventListener('visibilitychange', reset)
  reset()
  return {
    dispose() {
      active = false
      mutations.disconnect()
      document.removeEventListener('visibilitychange', reset)
      reset()
    },
  }
}
