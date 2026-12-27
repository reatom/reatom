import {
  type Action,
  action,
  type Atom,
  atom,
  bind,
  type BooleanAtom,
  type Computed,
  computed,
  reatomBoolean,
  top,
  withMiddleware,
} from '@reatom/core'

import {
  ignored,
  targetOf,
  type Collector,
  type Track,
  webCollector,
  type WebCollectorHost,
} from '../web-events/dom.ts'
import type { Monitoring } from './monitoring.ts'
import {
  campaignKeys,
  host,
  maxBytes,
  maxEvents,
  path,
  type Row,
  scrollDetails,
  token,
  webEvent,
} from './protocol.ts'

export interface AnalyticsLiteOptions {
  endpoint: string
  consent?: boolean
  monitoring?: Monitoring
  navigation?: 'spa' | 'manual'
  outboundLinks?: boolean
  fileDownloads?: boolean
  formSubmissions?: boolean
  /** Replace dynamic paths with public route templates. Return null to skip. */
  mapPath?: (pathname: string) => string | null
}

export interface AnalyticsLite
  extends
    Computed<{
      consent: boolean
      currentView: string | null
    }>,
    WebCollectorHost {
  consent: Computed<boolean>
  currentView: Computed<string | null>
  setConsent: Action<[allowed: boolean], void>
  pageView: Action<[], void>
  track: Action<[name: string], void>
  flush: Action<[], Promise<void>>
  dispose: Action<[], void>
}

// Share hooks across clients and leave later third-party wrappers intact.
let listeners: Set<() => void> | undefined
const restore: (() => void)[] = []
function observeHistory(onChange: () => void) {
  if (!listeners) {
    const group = (listeners = new Set<() => void>())
    for (const key of ['pushState', 'replaceState'] as const) {
      const original = history[key]
      const wrapped: History['pushState'] = function (this: History, ...args) {
        original.apply(this, args)
        group.forEach((fn) => fn())
      }
      try {
        history[key] = wrapped
        restore.push(() => {
          if (history[key] === wrapped) history[key] = original
        })
      } catch {
        /* popstate and manual reporting still work */
      }
    }
  }
  listeners.add(onChange)
  return () => {
    listeners?.delete(onChange)
    if (!listeners?.size) {
      listeners = undefined
      restore.splice(0).forEach((fn) => fn())
    }
  }
}

// Exclude every active Lite destination, even when clients share a collector.
const destinations = new Set<URL>()
function isExport(url: URL) {
  for (const target of destinations)
    if (url.origin === target.origin && url.pathname === target.pathname)
      return true
  return false
}

type Definitions = Map<
  string,
  {
    control: BooleanAtom
    install: (track: Track) => Collector
  }
>

export function reatomAnalyticsLite(
  options: AnalyticsLiteOptions,
): AnalyticsLite {
  const name = 'analyticsLite'
  const allowed = atom(false, name + '._allowed')
  const route = atom('', name + '._route')
  const consent = computed(() => allowed(), name + '.consent')
  const currentView = computed(() => route() || null, name + '.currentView')
  const definitions: Definitions = new Map()
  // An extension can be attached after a view has started in several roots.
  const views = new Set<(member: string) => void>()
  // Mutable queues, requests and browser subscriptions belong to a single root.
  const runtime = atom(
    () => createRuntime(options, allowed, route, pageView, definitions, views),
    name + '._runtime',
  )
  const pageView: Action<[], void> = action(() => {
    runtime().pageView()
  }, name + '.pageView')
  const register: WebCollectorHost[typeof webCollector] = (member, install) => {
    if (definitions.has(member)) throw new Error(member + ' already installed')
    const control = reatomBoolean(true, name + '.' + member).extend(
      withMiddleware(() => (next, ...params) => {
        const requested = next(...params)
        if (params.length) runtime().sync(member, requested)
        return requested
      }),
    )
    definitions.set(member, { control, install })
    views.forEach((sync) => sync(member))
    return control
  }
  const client = computed(
    () => ({ consent: consent(), currentView: currentView() }),
    name,
  ).extend(() => ({
    consent,
    currentView,
    pageView,
    setConsent: action(
      (value: boolean) => runtime().setConsent(value),
      name + '.setConsent',
    ),
    track: action((event: string) => runtime().track(event), name + '.track'),
    flush: action(() => runtime().flush(), name + '.flush'),
    dispose: action(() => runtime().dispose(), name + '.dispose'),
  }))
  if (options.consent === true) client.setConsent(true)
  return Object.assign(client, { [webCollector]: register })
}

function createRuntime(
  options: AnalyticsLiteOptions,
  allowed: Atom<boolean>,
  route: Atom<string>,
  recordView: () => void,
  definitions: Definitions,
  views: Set<(member: string) => void>,
) {
  const owner = top().root.frame
  let enabled = false,
    disposed = false
  const cleanup: (() => void)[] = []
  let endpoint: URL
  let viewStart = 0
  let generation = 0
  let rows: Row[] = []
  let bytes = 6
  let timer: ReturnType<typeof setTimeout> | undefined
  const requests = new Map<AbortController, Promise<void>>()

  const collectors = new Map<string, Collector>()
  const shortcuts = new Map<string, () => void>()
  function shortcut(
    member: string,
    type: string,
    handler: (event: Event) => void,
  ) {
    if (definitions.has(member)) return
    const listener = bind((event: Event) => {
      if (enabled && shortcuts.get(member) === remove) handler(event)
    }, owner)
    const remove = () => document.removeEventListener(type, listener, true)
    document.addEventListener(type, listener, true)
    shortcuts.set(member, remove)
  }
  const sync = bind((member: string, requested?: boolean) => {
    if (!enabled || !route()) return
    shortcuts.get(member)?.()
    shortcuts.delete(member)
    const { control, install } = definitions.get(member)!
    const current = collectors.get(member)
    if (!(requested ?? control())) {
      collectors.delete(member)
      current?.dispose()
    } else if (!current) {
      // Ignore callbacks from an old view, a revoked grant or a prior toggle.
      const track: Track = bind((name, attrs) => {
        if (collectors.get(member) !== collector || !enabled || !route()) return
        const event = webEvent(name, attrs)
        if (event) queue([Date.now(), route(), ...event])
      }, owner)
      const collector = install(track)
      collectors.set(member, collector)
    }
  }, owner)
  function stopView() {
    views.delete(sync)
    shortcuts.forEach((remove) => remove())
    shortcuts.clear()
    collectors.forEach((collector) => collector.dispose())
    collectors.clear()
  }

  function reset() {
    clearTimeout(timer)
    timer = undefined
    rows = []
    bytes = 6
  }

  function send() {
    if (!rows.length) return
    const body = JSON.stringify([1, rows])
    reset()
    if (requests.size >= 2) return
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 10000)
    async function post() {
      try {
        await fetch(endpoint.href, {
          method: 'POST',
          body,
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          redirect: 'error',
          signal: controller.signal,
        })
      } catch {
        /* Best effort. Never retry a potentially accepted batch. */
      }
    }
    requests.set(
      controller,
      post().finally(() => {
        clearTimeout(timeout)
        requests.delete(controller)
      }),
    )
  }
  async function flush() {
    send()
    await Promise.all(requests.values())
  }
  function queue(row: Row) {
    const size = new TextEncoder().encode(JSON.stringify(row)).length + 1
    if (bytes + size > maxBytes) send()
    rows.push(row)
    bytes += size
    if (rows.length === maxEvents) send()
    else if (document.hidden) {
      // Multiple vitals may arrive together just after visibilitychange.
      const batch = rows
      queueMicrotask(() => {
        if (batch === rows) send()
      })
    } else timer ??= setTimeout(send, 2000)
  }

  let lastPath = '',
    first = true
  let since: number | undefined,
    lastInput = 0,
    active = 0,
    depth = 0
  function scroll() {
    if (definitions.has('webScroll')) return
    const height = document.documentElement.scrollHeight
    if (height > 0)
      depth = Math.max(
        depth,
        Math.min(
          100,
          Math.round((100 * (window.scrollY + window.innerHeight)) / height),
        ),
      )
  }
  function resume() {
    if (!route() || document.hidden || since !== undefined) return
    lastInput = since = performance.now()
    scroll()
  }
  function input() {
    if (since === undefined) return
    const now = performance.now()
    active += Math.min(now - lastInput, 30000)
    lastInput = now
  }
  function finish(reason: 'hide' | 'navigation') {
    collectors.forEach((collector) => collector.flush?.(reason))
    if (since === undefined) return
    input()
    const visible = Math.min(2147483647, Math.round(lastInput - since))
    since = undefined
    const attrs: Parameters<Track>[1] = {}
    collectors.get('webScroll')?.engagement?.(attrs)
    const details = scrollDetails(attrs)
    const maximum = attrs['app.engagement.scroll_max_pct']
    const elapsed = Math.min(visible, Math.round(active))
    if (details && typeof maximum === 'number')
      queue([Date.now(), route(), 'e', visible, elapsed, maximum, ...details])
    else
      queue([
        Date.now(),
        route(),
        'e',
        visible,
        elapsed,
        definitions.has('webScroll') ? 0 : depth,
      ])
    active = 0
  }
  function pageView() {
    if (!enabled) return
    finish('navigation')
    stopView()
    depth = 0
    const url = new URL(location.href)
    viewStart = performance.now()
    lastPath = url.pathname
    route.set('')
    try {
      const mapped = options.mapPath ? options.mapPath(lastPath) : lastPath
      if (!path(mapped) || !enabled) return
      route.set(mapped)
    } catch {
      return
    }
    let ref = ''
    if (first && document.referrer) {
      try {
        const source = new URL(document.referrer)
        if (source.origin !== url.origin && host(source.hostname))
          ref = source.hostname
      } catch {
        /* Ignore malformed referrers. */
      }
    }
    first = false
    queue([
      Date.now(),
      route(),
      'v',
      ref,
      ...campaignKeys.map((key) => {
        const value = url.searchParams.get(key)
        return token(value) ? value : ''
      }),
    ])
    if (options.outboundLinks || options.fileDownloads)
      shortcut('webClicks', 'click', click)
    if (options.formSubmissions)
      shortcut('webForms', 'submit', (event) => {
        const node = targetOf(event)
        if (
          node instanceof Element &&
          !ignored(node, 'form', 'submit', 'form_submit')
        )
          queue([Date.now(), route(), 'f'])
      })
    views.add(sync)
    for (const member of definitions.keys()) sync(member)
    resume()
  }
  function navigate() {
    if (lastPath !== location.pathname) recordView()
  }
  function click(event: Event) {
    const node = targetOf(event)
    if (!(node instanceof Element) || ignored(node, 'click')) return
    const link = node.closest('a[href]')
    if (
      !(link instanceof HTMLAnchorElement) ||
      !/^https?:$/.test(link.protocol)
    )
      return
    const extension =
      /\.([a-z0-9]{1,10})$/i.exec(link.pathname)?.[1]?.toLowerCase() ?? ''
    if (
      options.fileDownloads &&
      (link.hasAttribute('download') ||
        /^(pdf|zip|gz|rar|7z|docx?|xlsx?|pptx?|csv|mp[34]|exe|dmg)$/.test(
          extension,
        ))
    ) {
      if (!ignored(node, 'download'))
        queue([Date.now(), route(), 'd', extension])
    } else if (
      options.outboundLinks &&
      link.origin !== location.origin &&
      host(link.hostname)
    ) {
      if (!ignored(node, 'outbound'))
        queue([Date.now(), route(), 'o', link.hostname])
    }
  }
  function hide() {
    finish('hide')
    send()
  }
  function listen(target: EventTarget, key: string, fn: (e: Event) => void) {
    const listener = bind(fn, owner)
    target.addEventListener(key, listener, { capture: true, passive: true })
    cleanup.push(() => target.removeEventListener(key, listener, true))
  }
  function setConsent(value: boolean) {
    if (disposed || allowed() === value || typeof window === 'undefined') return
    allowed.set(value === true)
    if (!allowed()) {
      enabled = false
      generation++
      stopView()
      cleanup.splice(0).forEach((fn) => fn())
      reset()
      requests.forEach((_, controller) => controller.abort())
      requests.clear()
      route.set('')
      lastPath = ''
      first = true
      since = undefined
      active = depth = 0
      return
    }
    if ((document as Document & { prerendering?: boolean }).prerendering)
      listen(document, 'prerenderingchange', activate)
    else activate()
  }
  function activate() {
    if (!allowed() || enabled) return
    try {
      endpoint = new URL(options.endpoint, document.baseURI)
    } catch {
      return
    }
    const target = endpoint
    destinations.add(target)
    cleanup.push(() => {
      destinations.delete(target)
    })
    enabled = true
    const session = generation
    if (options.navigation !== 'manual') {
      cleanup.push(observeHistory(bind(navigate, owner)))
      listen(window, 'popstate', navigate)
    }
    listen(window, 'pagehide', hide)
    listen(window, 'pageshow', resume)
    listen(document, 'visibilitychange', () =>
      document.hidden ? hide() : resume(),
    )
    for (const key of ['pointerdown', 'keydown', 'touchstart'])
      listen(window, key, input)
    listen(window, 'scroll', () => {
      if (since !== undefined) {
        scroll()
        input()
      }
    })
    recordView()
    if (options.monitoring && enabled && generation === session) {
      const initial = route()
      cleanup.push(
        options.monitoring(
          bind((signal, start) => {
            if (
              !route() ||
              generation !== session ||
              (start !== undefined && start < viewStart)
            )
              return
            const url =
              signal[0] === 'w' || signal[0] === 'n' ? initial : route()
            if (url) queue([Date.now(), url, ...signal])
          }, owner),
          isExport,
        ),
      )
    }
  }
  return {
    sync,
    setConsent,
    pageView,
    track(name: string) {
      if (route() && token(name)) queue([Date.now(), route(), 'c', name])
    },
    flush,
    dispose() {
      setConsent(false)
      disposed = true
    },
  }
}
