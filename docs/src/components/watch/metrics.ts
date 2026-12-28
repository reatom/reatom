import {
  areaSummary,
  isPackage,
  isArea,
  layerFor,
  bundle,
  packageName,
} from './hierarchy'
import { labels, areaKey, type Layer } from './layers'
import { catalog, type NodeId } from './catalog'
import { extensions } from './relations'
import { comparisons, type Sample, samples } from './sizes'
import { all, button, element, get } from './ui'

let compression: 'gzip' | 'brotli' = 'gzip'
let basis: 'bundled' | 'shared' = 'bundled'
export const moduleKey = (id: NodeId) => 'module:' + id
export const moduleOf = (key: string) =>
  isArea(key) || isPackage(key)
    ? layerFor(key)
    : (extensions[key]?.group ?? (key.slice(7) as NodeId))
export const titleOf = (key: string) =>
  isArea(key)
    ? labels[layerFor(key)]
    : isPackage(key)
      ? packageName(key)
      : key.startsWith('module:')
        ? catalog[moduleOf(key)].title
        : (extensions[key]?.exported ?? key)
export function formatSize(bytes: number) {
  if (Math.abs(bytes) < 1000) return bytes + ' B'
  return (Math.round(bytes / 10) / 100).toFixed(2) + ' kB'
}
function measurement(sample: Sample) {
  const shared = basis === 'shared'
  const bytes = (shared ? sample.shared! : sample.bundled)[
    compression === 'gzip' ? 0 : 1
  ]
  return {
    bytes,
    size: formatSize(bytes),
    basis:
      compressionName() + ' · ' + (shared ? 'shared' : 'bundled') + ' Core',
  }
}
const compressionName = () => (compression === 'gzip' ? 'gzip' : 'Brotli')
export function cost(key: string) {
  const sample = samples[bundle.sizeKey(key)]
  return sample ? measurement(sample).size : 'No entry'
}
export function description(key: string) {
  const sample = samples[bundle.sizeKey(key)]
  if (!sample) return 'No independent entry to measure.'
  const m = measurement(sample)
  return `${m.size} · ${m.basis}`
}
export function sizeGrid(key: string) {
  const s = samples[bundle.sizeKey(key)]
  const box = element('span', '', 'size-grid')
  if (!s?.traced || !s.tracedShared) return box
  const i = compression === 'gzip' ? 0 : 1
  box.append(
    element('span', compressionName()),
    element('span', 'With Core'),
    element('span', 'External Core'),
  )
  for (const [label, full, shared] of [
    ['Import', s.bundled, s.shared],
    ['+ Auto trace', s.traced, s.tracedShared],
  ] as const) {
    box.append(
      element('span', label),
      element('code', formatSize(full[i])),
      element('code', formatSize(shared[i])),
    )
  }
  if (s.pkg === '@reatom/core')
    box.append(
      element(
        'small',
        'External Core counts only the import wrapper and any added tracer.',
      ),
    )
  return box
}
export function meter(key: string) {
  const sample = samples[bundle.sizeKey(key)]
  if (!sample) return element('p', 'No independent entry to measure.')
  const m = measurement(sample)
  const el = button('', () => settings.showModal(), 'weight')
  const head = element('span')
  head.append(element('strong', m.size), element('span', m.basis + ' ⌄'))
  el.append(
    head,
    sizeGrid(key),
    element('code', sample.entry),
    element(
      'small',
      m.bytes.toLocaleString('en-US') +
        ' bytes · ' +
        (isArea(key)
          ? 'area example'
          : isPackage(key)
            ? 'package selection'
            : key.startsWith('module:')
              ? 'module example'
              : 'single export'),
    ),
  )
  el.title = 'Change size settings'
  return el
}

function delta(before: number, after: number) {
  const n = after - before
  return (n > 0 ? '+' : n < 0 ? '−' : '') + formatSize(Math.abs(n))
}
export function comparison(key: string, active?: boolean) {
  const report = comparisons[key]!
  const before = measurement(report.before),
    after = measurement(report.after)
  const block = element('section', '', 'compare')
  const heading = element('div')
  heading.append(
    element('strong', report.label),
    element('b', delta(before.bytes, after.bytes)),
  )
  block.append(heading)
  const max = Math.max(before.bytes, after.bytes)
  for (const [i, m] of [before, after].entries()) {
    const item = element('div', '', 'cost-row')
    const entry = i ? report.after.entry : report.before.entry
    const bar = element('i')
    bar.style.setProperty('--share', (100 * m.bytes) / max + '%')
    item.append(
      element('span', i ? 'After' : 'Before'),
      bar,
      element('code', m.size),
    )
    item.title = entry + ' · ' + m.bytes.toLocaleString('en-US') + ' bytes'
    if (active !== undefined) item.classList.toggle('picked', active === !!i)
    block.append(item)
  }
  block.append(
    element('p', 'Baseline · ' + report.baseline),
    element('small', after.basis),
  )
  if (key === 'reatomRoute') {
    block.append(
      element(
        'p',
        basis === 'shared'
          ? 'Router is part of Core. With Core external, only changes to the caller and telemetry code count.'
          : 'The host router is outside the baseline. Both builds include web analytics and URL sanitization.',
      ),
    )
  }
  const info = element('details')
  info.append(
    element('summary', 'What changed?'),
    element('code', report.before.entry + ' → ' + report.after.entry),
    element('small', before.bytes + ' → ' + after.bytes + ' bytes'),
  )
  block.append(info)
  return block
}

export function encodeUnits(params: URLSearchParams) {
  if (basis === 'shared') params.set('core', 'shared')
  if (compression === 'brotli') params.set('compression', 'brotli')
}

const settings = get('units-dialog') as HTMLDialogElement
export function setupMetrics(
  onChange: () => void,
  open: (key: string) => void,
  highlight: (nodes?: NodeId[]) => void,
) {
  const selector = get('bench-selector') as HTMLSelectElement
  for (const [key, c] of Object.entries(comparisons))
    selector.add(new Option(c.label, key))
  selector.value = 'reatomRoute'
  const renderBenchmark = () => {
    get('bench-report').replaceChildren(comparison(selector.value))
  }
  const show = () => highlight(comparisons[selector.value]!.nodes as NodeId[])
  selector.onchange = () => {
    renderBenchmark()
    if (get('bench-highlight').getAttribute('aria-pressed') === 'true') show()
  }
  get('bench-highlight').onclick = () => {
    if (get('bench-highlight').getAttribute('aria-pressed') === 'true')
      highlight()
    else show()
  }
  get('bench-api').onclick = () => open(selector.value)
  get('units').onclick = () => settings.showModal()
  settings.querySelector('button')!.onclick = () => settings.close()
  settings.onclick = (e) => {
    if (e.target === settings) settings.close()
  }
  function update() {
    renderBenchmark()
    get('units').querySelector('span')!.textContent = compressionName()
    get('units').dataset.basis = basis
    onChange()
  }
  settings.onchange = () => {
    compression = settings.querySelector<HTMLInputElement>(
      '[name=compression]:checked',
    )!.value as typeof compression
    basis = settings.querySelector<HTMLInputElement>('[name=basis]:checked')!
      .value as typeof basis
    update()
  }
  get('size-lens').onclick = () => {
    const pinned = get('map').classList.toggle('pinned')
    get('size-lens').setAttribute('aria-pressed', String(pinned))
  }
  return (params: URLSearchParams) => {
    compression = params.get('compression') === 'brotli' ? 'brotli' : 'gzip'
    basis = params.get('core') === 'shared' ? 'shared' : 'bundled'
    settings.querySelector<HTMLInputElement>(`[value="${basis}"]`)!.checked =
      true
    settings.querySelector<HTMLInputElement>(
      `[value="${compression}"]`,
    )!.checked = true
    update()
  }
}

// Works on nodes created by the explorer as well as the static Astro diagram.
export function setupTips(onHover: (id?: NodeId) => void) {
  const tip = get('tip')
  let hoverTimer: number
  let active: HTMLElement | undefined
  function hide() {
    clearTimeout(hoverTimer)
    if (active?.dataset.node) onHover()
    active = undefined
    tip.hidden = true
  }
  function show(el: HTMLElement) {
    if (!el.isConnected || !el.getClientRects().length) return
    active = el
    const key = el.dataset.measure
    const title = key ? titleOf(key) : el.dataset.heading!
    const summary = key
      ? isArea(key)
        ? areaSummary(layerFor(key))
        : isPackage(key)
          ? 'Exports used by ' +
            labels[layerFor(key)] +
            '. Open the package to explore methods.'
          : (extensions[key] ?? catalog[moduleOf(key)]).summary
      : el.getAttribute('aria-description')!
    tip.replaceChildren(element('strong', title), element('p', summary))
    if (key) {
      const sample = samples[bundle.sizeKey(key)]
      const report = comparisons[key]
      tip.append(sizeGrid(key))
      if (sample)
        tip.append(
          element(
            'code',
            isArea(key) || key.startsWith('module:')
              ? sample.entry
              : isPackage(key)
                ? bundle.count(key) + ' methods in this area'
                : sample.pkg,
          ),
        )
      if (report) {
        const diff = delta(
          measurement(report.before).bytes,
          measurement(report.after).bytes,
        )
        tip.append(element('p', diff + ' vs ' + report.baseline, 'tip-context'))
      }
    }
    if (el.dataset.node) onHover(el.dataset.node as NodeId)
    tip.hidden = false
    const { top, left, width, height } = el.getBoundingClientRect()
    const x = key ? left + width / 2 - tip.offsetWidth / 2 : left + width + 12
    const y = key ? top + height + 13 : top
    tip.style.left =
      Math.max(10, Math.min(x, innerWidth - tip.offsetWidth - 10)) + 'px'
    const adjusted =
      y + tip.offsetHeight > innerHeight - 62 && top > tip.offsetHeight + 20
        ? top - tip.offsetHeight - 13
        : y
    tip.style.top =
      Math.max(8, Math.min(innerHeight - tip.offsetHeight - 8, adjusted)) + 'px'
  }
  const find = (target: EventTarget | null) =>
    target instanceof Element
      ? target.closest<HTMLElement>('[data-measure],[data-heading]')
      : null
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse' || e.buttons) return
    const el = find(e.target)
    if (!el || el === find(e.relatedTarget) || el.matches(':disabled')) return
    hide()
    hoverTimer = window.setTimeout(() => show(el), 180)
  })
  document.addEventListener('pointerout', (e) => {
    if (find(e.target) !== find(e.relatedTarget)) hide()
  })
  document.addEventListener('focusin', (e) => {
    const el = find(e.target)
    if (el?.matches(':focus-visible')) {
      hide()
      hoverTimer = window.setTimeout(() => show(el), 120)
    }
  })
  document.addEventListener('focusout', hide)
  document.addEventListener('pointerdown', hide, true)
  document.addEventListener('scroll', hide, true)
  window.addEventListener('resize', hide)
  return hide
}

export function updateMarkers() {
  for (const node of all('[data-node]')) {
    const id = node.dataset.node as Layer
    const key = areaKey(id)
    const total = bundle.count(key)
    const label = node.querySelector('[data-count]')
    if (label) label.textContent = total + (total === 1 ? ' API' : ' APIs')
    node.dataset.measure = key
    node.setAttribute(
      'aria-description',
      areaSummary(id) + ' ' + description(key),
    )
    const marker = node.querySelector<HTMLElement>('.node-size')!
    marker.replaceChildren(
      element('b', cost(key)),
      element('span', bundle.count(key) + ' APIs'),
    )
  }
}
