import { privateTarget } from './field.ts'
import { capture, label, type Collector, type Track } from './dom.ts'

export interface WebClicksOptions {
  outbound?: boolean
  downloads?: boolean
}

export const installClicks = (
  track: Track,
  options: WebClicksOptions,
): Collector => {
  const forwarded = new WeakSet<Element>()
  return {
    dispose: capture(['click', 'auxclick'], (event) => {
      if (event.type === 'auxclick' && (event as MouseEvent).button !== 1)
        return
      const target = event.target
      if (!(target instanceof Element) || privateTarget(target)) return
      if (forwarded.delete(target)) return
      const link = target.closest('a[href]')
      const named = target.closest('[data-analytics-click]')
      const name = named && label(named, 'click')
      if (named && !name) return
      // Activating a label can dispatch another click on the associated input.
      const control = target.closest('label')?.control
      if (name && control && control !== target && !link) {
        forwarded.add(control)
        queueMicrotask(() => forwarded.delete(control))
      }
      const attrs: Record<string, string> = name ? { 'target.name': name } : {}
      // One event per activation. Never export URLs, filenames or link text.
      if (
        link instanceof HTMLAnchorElement &&
        /^https?:$/.test(link.protocol)
      ) {
        if (
          options.downloads !== false &&
          (link.hasAttribute('download') ||
            /\.(pdf|zip|gz|tar|7z|rar|docx?|xlsx?|pptx?|csv|mp[34]|mov|dmg|exe)$/i.test(
              link.pathname,
            ))
        ) {
          track('app.download', attrs, event)
          return
        }
        if (options.outbound !== false && link.origin !== location.origin) {
          track('app.outbound', attrs, event)
          return
        }
      }
      if (name) track('app.click', attrs, event)
    }),
  }
}
