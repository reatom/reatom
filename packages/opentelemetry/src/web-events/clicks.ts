import { privateTarget } from './field.ts'
import {
  capture,
  label,
  selector,
  targetOf,
  type Collector,
  type Track,
} from './dom.ts'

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
      const target = targetOf(event)
      if (
        !(target instanceof Element) ||
        privateTarget(target, 'click', event.type)
      )
        return
      if (forwarded.delete(target)) return
      const link = target.closest('a[href]')
      const named = target.closest(selector('click'))
      const control = target.closest('label')?.control
      const interactive =
        named ??
        target.closest(
          'button,a[href],summary,input,select,textarea,[role=button],[role=link],[role=tab],[role=menuitem],[role=checkbox],[role=switch],[tabindex],[onclick]',
        )
      if (!interactive || (control && privateTarget(control, 'click'))) return
      const name = label(interactive, 'click')
      if (!name) return
      // Activating a label can dispatch another click on the associated input.
      if (control && control !== target && !link) {
        forwarded.add(control)
        queueMicrotask(() => forwarded.delete(control))
      }
      const attrs = { 'target.name': name }
      // One event per activation. Never export URLs, filenames or link text.
      let kind = 'click'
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
        )
          kind = 'download'
        else if (options.outbound !== false && link.origin !== location.origin)
          kind = 'outbound'
      }
      if (kind === 'click' || !privateTarget(target, kind))
        track('app.' + kind, attrs, event)
    }),
  }
}
