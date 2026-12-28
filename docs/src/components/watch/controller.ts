import type { Place } from './space'
import { mapCamera } from './camera'
import { catalog, type NodeId } from './catalog'
import { makeExplorer } from './explorer'
import { connections, ids, groups, profiles } from './map'
import {
  areasFor,
  bundle,
  members,
  setBundle,
  layerFor,
  pathTo,
} from './hierarchy'
import { areaKey, layers, layerOf, layerIds, type Layer } from './layers'
import {
  comparison,
  cost,
  encodeUnits,
  moduleKey,
  setupMetrics,
  updateMarkers,
  titleOf,
  setupTips,
} from './metrics'
import { extensions } from './relations'
import { stories, type Story } from './stories'
import { all, button, element, get } from './ui'

const nodeId = (el: HTMLElement) => el.dataset.node as Layer
const nodes = all('[data-node]')
const wires = all('.wire')
const dots = all('[data-dot]')
const viewport = get('viewport')
const filters = Array.from(
  document.querySelectorAll<HTMLInputElement>('[data-filter]'),
)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const guide = get('guide') as HTMLDialogElement
const finder = get('finder') as HTMLDialogElement
const query = get('query') as HTMLInputElement
const playing = () => timer !== undefined
let tab = 'stories'
let story: Story | undefined
let index = 0
let timer: number | undefined
let speed = 1

let included = new Set(ids)
let comparing = false
let benchmark: NodeId[] | undefined
const routing = () => included.has('router')
// Search and tours can temporarily reveal a branch outside the selected profile.
function project(place?: Place) {
  const enabled = new Set(story ? ids : included)
  if (comparing)
    for (const id of [
      'analytics',
      'browser',
      'core',
      'auto',
      'consent',
    ] as const)
      enabled.add(id)
  for (const id of benchmark ?? []) enabled.add(id)
  // Keep the entire traversal path visible after following a search result
  // outside a profile, including when a link leads back into the profile.
  for (let p = place; p?.parent; p = p.parent) {
    if (extensions[p.key]) enabled.add(extensions[p.key]!.group)
    else if (
      !members.get(p.key)?.some((api) => enabled.has(extensions[api]!.group))
    ) {
      for (const id of layers[layerFor(p.key)]) enabled.add(id)
    }
  }
  setBundle(enabled)
}
const connected = (i: number) =>
  connections[i]!.links.some(
    ({ source, target }) =>
      bundle.visible.has(source) && bundle.visible.has(target),
  )
const neighbours = (id: Layer) =>
  connections.flatMap(({ from, to }, i) =>
    !connected(i) ? [] : from === id ? [to] : to === id ? [from] : [],
  )

function paint(hover?: Layer) {
  const step = story?.steps[index]
  let focus = step && layerOf(step.focus)
  let related = areasFor(step?.related ?? [])
  if (explorer.active()) {
    focus = layerFor(explorer.active()!.key)
    related = []
  } else if (comparing) {
    focus = routing() ? 'router' : 'analytics'
    related = ['core', 'analytics', 'router', 'consent', 'browser']
  } else if (benchmark && !hover && !story) {
    focus = layerOf(benchmark[0]!)
    related = ['core', ...areasFor(benchmark)]
  } else if (hover) {
    focus = hover
    related = neighbours(focus)
  }
  const lit = new Set([focus, ...related])
  const enabled = (id: Layer) => bundle.visible.has(areaKey(id))
  for (const node of nodes) {
    const id = nodeId(node)
    const off = !enabled(id)
    node.classList.toggle('dim', Boolean(focus) && !lit.has(id))
    node.classList.toggle('lit', Boolean(focus) && lit.has(id))
    node.classList.toggle('active', id === focus)
    node.classList.toggle('off', off)
    node.toggleAttribute('disabled', off)
  }
  for (const dot of dots)
    dot.classList.toggle('excluded', !enabled(dot.dataset.dot as Layer))
  for (const [i, wire] of wires.entries()) {
    const a = wire.dataset.from as Layer,
      b = wire.dataset.to as Layer
    const visible = enabled(a) && enabled(b) && connected(i)
    const on =
      visible &&
      !!focus &&
      lit.has(a) &&
      lit.has(b) &&
      (!hover || a === focus || b === focus)
    wire.classList.toggle('off', !visible)
    wire.classList.toggle(
      'secondary',
      connections[i]!.secondary && included.size === ids.length && !story,
    )
    wire.classList.toggle('lit', on)
    wire.classList.toggle(
      'dim',
      !!focus && !on && visible && !wire.classList.contains('secondary'),
    )
  }
}

function updateFilters() {
  for (const input of filters)
    input.checked = included.has(input.dataset.filter as NodeId)
  for (const el of all('[data-profile]')) {
    const profile = profiles[el.dataset.profile!]!
    el.setAttribute(
      'aria-pressed',
      String(
        profile.length === included.size &&
          profile.every((id) => included.has(id)),
      ),
    )
  }
  get('route-toggle').setAttribute('aria-checked', String(routing()))
  get('counter').textContent =
    layerIds.filter((layer) => bundle.visible.has(areaKey(layer))).length +
    ' areas'
}

function render() {
  project(explorer.active()?.place)
  updateMarkers()
  get('tip').hidden = true
  const depth = explorer.level()
  get('tabs').hidden = comparing || depth > 0 || !!story
  get('stories').hidden = get('tabs').hidden || tab !== 'stories'
  get('bundles').hidden = get('tabs').hidden || tab !== 'bundles'
  get('tour').hidden = comparing || !story || depth > 0
  get('route-info').hidden = !comparing || depth > 0
  for (const el of all('[data-depth]'))
    el.setAttribute(
      'aria-current',
      String(Number(el.dataset.depth) === Math.min(depth, 2)),
    )
  get('levels').hidden = (!!story && !depth) || (comparing && !depth)
  get('map-label').textContent = depth
    ? ['', 'Packages', 'Methods', 'Dependencies'][depth]!
    : comparing
      ? 'Navigation'
      : story
        ? story.title
        : benchmark
          ? 'Build comparison'
          : 'Architecture map'
  get('counter').hidden = comparing || !!depth || !!story || !!benchmark
  for (const el of all('[data-tab]'))
    el.setAttribute('aria-pressed', String(el.dataset.tab === tab))
  updateFilters()
  paint()
  requestLink()
}

function requestLink() {
  // Holding an arrow key should not exhaust WebKit's history update limit.
  clearTimeout(hashTimer)
  hashTimer = window.setTimeout(syncHash, 140)
}

let hashTimer: number
function syncHash() {
  const params = new URLSearchParams()
  if (story) {
    params.set('story', story.id)
    params.set('step', String(index + 1))
  }

  const api = explorer.active()
  if (api) {
    params.set('api', api.key)
    if (extensions[api.key]) params.set('view', api.mode)
    const filters = explorer.linkFilters()
    if (filters !== undefined) params.set('relations', filters)
  }
  if (included.size !== ids.length)
    params.set('modules', ids.filter((id) => included.has(id)).join(','))
  encodeUnits(params)
  const hash = params.toString()
  if (hash !== location.hash.slice(1)) {
    const url = new URL(location.href)
    url.hash = hash
    history.replaceState(history.state, '', url)
  }
}

function refocus() {
  if (explorer.active()) return
  else if (comparing)
    camera(
      ['router', 'analytics', 'browser', 'auto', 'core', 'consent'],
      routing() ? 'router' : 'analytics',
    )
  else if (story) {
    const step = story.steps[index]!
    camera([step.focus, ...step.related], step.focus)
  } else if (benchmark) camera(['core', ...benchmark])
  else if (included.size === ids.length) camera()
  else camera([...included])
}

function setBenchmark(nodes?: NodeId[]) {
  benchmark = nodes
  get('bench-highlight').setAttribute('aria-pressed', String(!!nodes))
  get('bench-highlight').textContent = nodes ? 'Clear focus' : 'Highlight'
}
function showBenchmark(nodes?: NodeId[]) {
  setBenchmark(nodes)
  render()
  refocus()
}
function goHome(nextTab = tab) {
  setBenchmark()
  pause()
  tab = nextTab
  comparing = false
  if (explorer.active()) explorer.close()
  story = undefined
  render()
  refocus()
}
function back() {
  if (explorer.active()) explorer.back()
  else if (comparing) closeCompare()
  else if (story) {
    const id = story.id
    goHome()
    document.querySelector<HTMLElement>(`[data-story="${id}"]`)?.focus()
  } else goHome('stories')
}
function closeCompare() {
  comparing = false
  render()
  refocus()
}
let visit = 1
const visits = all('#visits button')
function showVisit(i: number) {
  visit = i
  visits.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)))
  get('router-impact').replaceChildren(comparison('reatomRoute', routing()))
  get('route-label').textContent = routing()
    ? 'Matched route'
    : 'Host navigation'
  const pattern = i === 2 ? '/checkout' : '/goods/:id'
  get('route-path').textContent = routing()
    ? 'urlAtom → ' + pattern
    : 'pageView() → ' + pattern
  get('route-copy').textContent = routing()
    ? 'With consent, each URL change opens a view. Resolve the public template with reatomRoutePattern before the collector reads the path.'
    : 'Choose manual navigation to report each completed transition after the initial view. Supply your own public template. Automatic detection tries the Navigation API, then popstate.'
  get('route-trace').textContent = !routing()
    ? 'The host controls span boundaries. A page view alone does not start a Reatom route trace.'
    : [
        'Opening the product route starts a root span. It covers the loader. Later actions can still use the trace.',
        'Only the product ID changes. A new view shares the product trace, and the next action carries the new view ID.',
        'Checkout matches a different route. Its loader opens a fresh trace, so the checkout action and its requests can share that trace.',
      ][i]!
}
visits.forEach(
  (b, i) =>
    (b.onclick = () => {
      showVisit(i)
      camera(
        ['router', 'analytics', 'core', 'auto', 'browser'],
        routing() && i !== 1 ? 'router' : 'analytics',
      )
    }),
)
function compare() {
  if (explorer.active()) explorer.close()
  setBenchmark()
  pause()
  if (routing()) included.delete('router')
  else included.add('router')
  comparing = true
  showVisit(visit)
  render()
  refocus()
}
get('route-toggle').onclick = compare
get('route-close').onclick = closeCompare

get('exit').onclick = () => goHome('stories')
get('overview').onclick = () => {
  included = new Set(ids)
  goHome('stories')
}
for (const el of all('[data-tab]')) el.onclick = () => goHome(el.dataset.tab)
for (const el of all('[data-profile]'))
  el.onclick = () => {
    included = new Set(profiles[el.dataset.profile!])
    goHome('bundles')
  }
for (const input of filters)
  input.onchange = () => {
    if (benchmark) setBenchmark()
    const id = input.dataset.filter as NodeId
    if (id === 'router') return compare()
    if (input.checked) included.add(id)
    else included.delete(id)
    comparing = false
    render()
    refocus()
  }
for (const node of nodes) node.onclick = () => openApi(areaKey(nodeId(node)))
for (const btn of all('[data-depth]'))
  btn.onclick = () => {
    const depth = +btn.dataset.depth!
    if (!depth) return explorer.close()
    const key = explorer.active()?.key ?? areaKey('core')
    const path = pathTo(key)
    openApi(path[depth - 1] ?? bundle.list(areaKey(layerFor(key)))[0]!)
  }
function pause() {
  clearTimeout(timer)
  timer = undefined
  get('play').classList.remove('playing')
  get('play').querySelector('span')!.textContent =
    story && index === story.steps.length - 1 ? 'Replay' : 'Play'
  get('progress').querySelector('.playing')?.classList.remove('playing')
}
function showStep(n: number, play = false) {
  if (!story) return
  index = Math.max(0, Math.min(n, story.steps.length - 1))
  const step = story.steps[index]!
  pause()
  comparing = false

  get('tour-title').textContent =
    `${story.title} · ${index + 1} / ${story.steps.length}`
  get('step-title').textContent = step.title
  get('step-text').textContent = step.text
  get('step-code').textContent = step.code
  get('step-api').textContent = 'Explore ' + titleOf(step.api) + ' →'
  get('step-api').onclick = () => openApi(step.api)
  get('prev').toggleAttribute('disabled', index === 0)
  get('next').toggleAttribute('disabled', index === story.steps.length - 1)
  const segments = all('#progress button')
  segments.forEach(
    (b, i) => (b.className = i === index ? 'current' : i < index ? 'past' : ''),
  )
  all('#timeline button').forEach((b, i) =>
    b.setAttribute('aria-current', i === index ? 'step' : 'false'),
  )
  render()
  get('tour').querySelector('.scroll')!.scrollTop = 0
  refocus()
  if (play) {
    const delay = 11500 / speed
    timer = window.setTimeout(() => {
      if (story && index < story.steps.length - 1) showStep(index + 1, true)
      else pause()
    }, delay)
    segments[index]!.style.setProperty('--step-time', delay + 'ms')
    segments[index]!.classList.add('playing')
    get('play').classList.add('playing')
    get('play').querySelector('span')!.textContent = 'Pause'
  }
}
function startStory(selection: Story, n = 0, play = true) {
  tab = 'stories'
  story = selection
  get('timeline').replaceChildren(
    ...story.steps.map((step, i) => {
      const el = button(step.title, () => showStep(i))
      const num = document.createElement('span')
      num.textContent = String(i + 1).padStart(2, '0')
      el.prepend(num)
      return el
    }),
  )
  get('progress').replaceChildren(
    ...story.steps.map((step, i) => {
      const el = button('', () => showStep(i))
      el.setAttribute('aria-label', step.title)
      el.title = step.title
      return el
    }),
  )
  showStep(n, play && !document.documentElement.hasAttribute('data-still'))
  get('play').focus({ preventScroll: true })
}
for (const el of all('[data-story]'))
  el.onclick = () => startStory(stories.find((s) => s.id === el.dataset.story)!)
get('prev').onclick = () => showStep(index - 1)
get('next').onclick = () => showStep(index + 1)
get('play').onclick = () =>
  playing()
    ? pause()
    : showStep(index === story!.steps.length - 1 ? 0 : index, true)
get('speed').onclick = () => {
  speed = speed === 1 ? 1.5 : speed === 1.5 ? 2 : speed === 2 ? 0.75 : 1
  get('speed').textContent = speed + '×'
  if (playing()) showStep(index, true)
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
function motion(on: boolean) {
  document.documentElement.toggleAttribute('data-still', !on)
  get('motion').setAttribute('aria-pressed', String(on))
  if (!on) pause()
}
motion(!reduced.matches)
reduced.onchange = () => motion(!reduced.matches)
get('motion').onclick = () =>
  motion(document.documentElement.hasAttribute('data-still'))

const hideTip = setupTips((id) => {
  if (!story && !explorer.active() && !comparing) paint(id && layerOf(id))
})
const camera = mapCamera(
  viewport,
  () => explorer.active(),
  (p) => {
    pause()
    explorer.select(p)
  },
  hideTip,
)
const explorer = makeExplorer(
  () => {
    hideTip()
    render()
    camera.repaint()
  },
  (p) => camera.focus(p),
  project,
)
function openApi(key: string) {
  pause()
  explorer.open(key)
}
get('api-entry').onclick = () => openApi('withWebAnalyticsPreset')
get('api-entry').querySelector('span')!.textContent = String(
  Object.keys(extensions).length,
)
for (const el of all('[data-story]')) {
  el.dataset.heading = stories.find((s) => s.id === el.dataset.story)!.title
}
const restoreUnits = setupMetrics(
  () => {
    updateMarkers()
    requestLink()
    if (comparing) showVisit(visit)
    explorer.refresh()
  },
  openApi,
  showBenchmark,
)
const units = get('units-dialog') as HTMLDialogElement
units.addEventListener('beforetoggle', pause)

function find() {
  const q = query.value.toLowerCase().trim().replace(/\(\)$/, '')
  const apiResults = Object.keys(extensions)
    .filter((key) => key.toLowerCase().includes(q))
    .sort(
      (a, b) => Number(b.toLowerCase() === q) - Number(a.toLowerCase() === q),
    )
    .map((key) => {
      const row = button(key, () => {
        finder.close()
        openApi(key)
      })
      row.append(element('code', cost(key)))
      return row
    })
  const results = ids.flatMap((id) => {
    const entry = catalog[id]
    const api = entry.api.find((name) => name.toLowerCase().includes(q))
    if (!api && !entry.title.toLowerCase().includes(q)) return []
    const el = button(entry.title, () => {
      finder.close()
      if (explorer.active()) explorer.close()
      openApi(moduleKey(id))
    })
    const code = document.createElement('code')
    code.textContent = api ?? groups[id]
    el.append(code)
    return [el]
  })
  get('results').replaceChildren(
    ...(q ? [...apiResults, ...results] : [...results, ...apiResults]),
  )
  if (!results.length && !apiResults.length)
    get('results').append(
      Object.assign(document.createElement('p'), {
        textContent: 'No matches. Try “trace” or “form”.',
      }),
    )
}
query.oninput = find
query.onkeydown = (e) => {
  if (e.key === 'Enter') {
    // Don't activate the inspector's newly focused Back button on keypress.
    e.preventDefault()
    get('results').querySelector('button')?.click()
  }
}
get('search').onclick = () => {
  pause()
  query.value = ''
  find()
  finder.showModal()
  query.focus()
}
get('help').onclick = () => {
  pause()
  guide.showModal()
}
for (const dialog of [guide, finder]) {
  dialog.querySelector('button')!.onclick = () => dialog.close()
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close()
  }
}
document.addEventListener('keydown', (e) => {
  if (
    guide.open ||
    finder.open ||
    units.open ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey
  )
    return
  if (e.key === 'Escape') back()
  else if (e.key === '/') {
    e.preventDefault()
    get('search').click()
  } else if (e.key === '0') get('fit').click()
  else if (e.key === '+' || e.key === '=') get('plus').click()
  else if (e.key === '-') get('minus').click()
  else if (explorer.active()) return
  else if (story && !comparing) {
    if (e.key === 'ArrowRight') get('next').click()
    if (e.key === 'ArrowLeft') get('prev').click()
    if (e.key === ' ' && document.activeElement === document.body) {
      e.preventDefault()
      get('play').click()
    }
  }
})
function restore() {
  const hash = new URLSearchParams(location.hash.slice(1))
  const id = hash.get('module') as NodeId
  const match = stories.find((item) => item.id === hash.get('story'))
  if (explorer.active()) explorer.close()
  const saved = hash.get('modules')?.split(',')
  included = new Set(
    saved ? ids.filter((id) => id === 'core' || saved.includes(id)) : ids,
  )
  restoreUnits(hash)
  goHome()
  if (match)
    startStory(match, (parseInt(hash.get('step') ?? '1', 10) || 1) - 1, false)
  if (ids.includes(id)) openApi(moduleKey(id))
  const key = hash.get('api')
  const mode = hash.get('view')
  if (key === 'module:actions') openApi('action')
  else if (key)
    explorer.open(
      key,
      mode === 'users' || mode === 'uses' || mode === 'links'
        ? mode
        : undefined,
      hash.get('relations') ?? undefined,
    )
}
window.onhashchange = restore
restore()
