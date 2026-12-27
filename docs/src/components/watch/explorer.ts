import { catalog } from './catalog'
import { type Kind, type Mode, types } from './graph'
import {
  areaSummary,
  isArea,
  isPackage,
  layerFor,
  bundle,
  packageOf,
  pathTo,
} from './hierarchy'
import { areaKey, labels, layerIds, layers, type Layer } from './layers'
import { colors, groups } from './map'
import { comparison, cost, meter, moduleKey, titleOf } from './metrics'
import { extensions } from './relations'
import { comparisons, samples } from './sizes'
import { all, button, element, get } from './ui'

import { ancestors, canonical, world, type Place } from './space'
import type { Selection } from './scene'
const kinds = Object.keys(types) as Kind[]
export function makeExplorer(
  onChange: () => void,
  focus: (p: Place) => void,
  project: (place: Place) => void,
) {
  const view = get('explorer')
  const jump = get('api-jump') as HTMLSelectElement
  const legend = get('api-legend')
  let state: (Selection & { key: string }) | undefined
  const here = () => state
  const level = () => (state ? pathTo(state.key).length : 0)
  const saved = new WeakMap<Place, Selection>()
  jump.onchange = () => open(areaKey(jump.value as Layer))
  const modes = all('[data-view]')
  for (const el of modes)
    el.onclick = () => {
      const f = here()!
      f.mode = el.dataset.view as Mode
      draw()
      onChange()
    }
  for (const kind of kinds) {
    const [label, color, definition] = types[kind]
    const control = button(label, () => {
      const f = here()!
      if (!f.filters.delete(kind)) f.filters.add(kind)
      draw()
      onChange()
    })
    control.style.setProperty('--link', color)
    control.title = definition
    control.dataset.kind = kind
    legend.append(control)
  }

  function draw() {
    if (!state) return
    const { key, mode, filters } = state
    get('api-modes').hidden = legend.hidden = !extensions[key]
    for (const el of modes)
      el.setAttribute('aria-pressed', String(el.dataset.view === mode))
    for (const el of all('#api-legend [data-kind]')) {
      const kind = el.dataset.kind as Kind
      el.hidden = kind === 'integrations' && mode !== 'links'
      el.setAttribute('aria-pressed', String(filters.has(kind)))
    }
  }
  function show() {
    const key = state?.key
    view.hidden = !key
    if (!key) {
      onChange()
      return
    }
    project(state!.place)
    jump.replaceChildren(
      ...layerIds
        .filter((id) => bundle.visible.has(areaKey(id)))
        .map(
          (id) =>
            new Option(labels[id] + ' · ' + bundle.count(areaKey(id)), id),
        ),
    )
    const layer = layerFor(key),
      api = extensions[key]
    const group = groups[layer]
    view.style.setProperty('--tone', colors[group])
    jump.value = layer
    const path = ancestors(state!.place).slice(-10)
    const area = isArea(key),
      pkg = isPackage(key)
    get('api-package').textContent = area
      ? 'Area  /  ' +
        bundle.list(areaKey(layer)).length +
        ' package' +
        (bundle.list(areaKey(layer)).length > 1 ? 's' : '')
      : pkg
        ? 'Package  /  ' + labels[layer]
        : samples[key]!.pkg === 'internal'
          ? 'Internal · @reatom/opentelemetry'
          : samples[key]!.pkg!
    get('api-title').textContent = titleOf(key)
    get('api-description').textContent =
      api?.summary ??
      (area
        ? areaSummary(layer)
        : 'This branch shows the exports used by ' +
          labels[layer] +
          '. The size below covers those exports together.')
    get('api-size').replaceChildren(meter(key))
    get('api-impact').replaceChildren(
      ...(comparisons[key] ? [comparison(key)] : []),
    )
    const list = bundle.list(area || pkg ? key : packageOf(key))
    const siblings = get('api-siblings')
    siblings.replaceChildren(
      ...list.map((name) => {
        const el = button(titleOf(name), () => open(name))
        el.setAttribute('aria-current', String(key === name))
        el.dataset.measure = name
        el.append(element('code', cost(name)))
        return el
      }),
    )
    const related = element('div', '', 'label')
    related.textContent = 'Module guides'
    siblings.append(related)
    for (const m of layers[layer]) {
      if (!bundle.visible.has(moduleKey(m))) continue
      const details = element('details'),
        c = catalog[m]
      details.append(
        element('summary', c.title),
        ...c.details.map((p) => element('p', p)),
      )
      const guide = document.querySelector<HTMLAnchorElement>(
        '[data-guide="' + m + '"]',
      )
      if (guide) {
        const link = guide.cloneNode(true) as HTMLAnchorElement
        link.removeAttribute('data-guide')
        details.append(link)
      }
      siblings.append(details)
    }

    const crumbs = get('crumbs')
    crumbs.replaceChildren(
      button('Overview', close),
      ...path.map((part, i) => {
        const el = button(titleOf(part.key), () => visit(part))
        el.title = titleOf(part.key)
        if (i === path.length - 1) el.setAttribute('aria-current', 'page')
        return el
      }),
    )
    crumbs.scrollLeft = crumbs.scrollWidth
    get('api-panel').querySelector('.scroll')!.scrollTop = 0
    draw()
    onChange()
  }
  function select(place: Place, mode?: Mode, relations?: string) {
    const key = place.key
    const previous = saved.get(place)
    const inherit =
      place.link && state?.place === place.parent ? state : undefined
    const m =
      mode ??
      previous?.mode ??
      inherit?.mode ??
      (key === 'withWebAnalyticsPreset' ? 'uses' : 'links')
    const filters =
      relations !== undefined
        ? new Set(kinds.filter((k) => relations.split(',').includes(k)))
        : new Set(previous?.filters ?? inherit?.filters ?? kinds)
    state = place === world ? undefined : { place, key, mode: m, filters }
    if (state) saved.set(place, state)
    show()
  }
  function visit(place: Place, mode?: Mode, relations?: string) {
    select(place, mode, relations)
    focus(place)
  }
  function open(key: string, mode?: Mode, relations?: string) {
    if (!key.includes('|') && Object.hasOwn(samples, key))
      visit(canonical(key), mode, relations)
  }
  function close() {
    visit(world)
  }
  function back() {
    visit(state?.place.parent ?? world)
  }
  get('api-back').onclick = back
  get('api-close').onclick = close
  return {
    active: here,
    level,
    open,
    back,
    close,
    select,
    linkFilters() {
      const f = here()
      if (!f) return
      if (f.filters.size !== kinds.length)
        return kinds.filter((k) => f.filters.has(k)).join(',')
      return undefined
    },
    refresh() {
      if (here()) show()
    },
  }
}
