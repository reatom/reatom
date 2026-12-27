import { types, matches, type LinkFilter } from './graph'
import { bundle, isArea, isPackage, layerFor } from './hierarchy'
import { colors, groups, width, height } from './map'
import { cost, titleOf } from './metrics'
import {
  ancestors,
  children,
  inside,
  world,
  type Place,
  type Box,
} from './space'
import { button, element, get } from './ui'

export type Selection = LinkFilter & { place: Place }
const fade = (v: number, lo: number, hi: number) =>
  Math.max(0, Math.min(1, (v - lo) / (hi - lo)))
const svgNS = 'http://www.w3.org/2000/svg'
function lines(place: Place) {
  const svg = document.createElementNS(svgNS, 'svg')
  svg.setAttribute('viewBox', '0 0 1000 1000')
  svg.setAttribute('preserveAspectRatio', 'none')
  svg.setAttribute('aria-hidden', 'true')
  for (const [i, child] of children(place).entries()) {
    const branch = document.createElementNS(svgNS, 'g')
    const path = document.createElementNS(svgNS, 'path')
    const dx = child.x * 1000 - 500,
      dy = child.y * 1000 - 500
    // Bend the two halves in opposite directions, preserving both anchors.
    const bend = i % 2 ? 0.115 : -0.115
    path.setAttribute(
      'd',
      `M500 500 c${dx * 0.46 - dy * bend} ${dy * 0.46 + dx * bend} ${dx * 0.54 + dy * bend} ${dy * 0.54 - dx * bend} ${dx} ${dy}`,
    )
    if (child.link) branch.style.color = types[child.link.kind][1]
    branch.append(path)
    svg.append(branch)
    // Integrations describe compatibility. A moving dot would imply ownership.
    if (child.link?.kind === 'integrations') continue
    const pulse = path.cloneNode() as SVGPathElement
    pulse.setAttribute('pathLength', '100')
    pulse.classList.add('current')
    pulse.style.animationDelay = -i * 0.67 + 's'
    if (child.link?.incoming) pulse.style.animationDirection = 'reverse'
    branch.append(pulse)
  }
  return svg
}
function tile(place: Place, visit: (p: Place) => void) {
  const { key, link } = place
  const area = isArea(key),
    pkg = isPackage(key)
  const group = groups[layerFor(key)]
  const root = element(
    'div',
    '',
    'cell ' + (area ? 'area' : pkg ? 'package' : 'export'),
  )
  const heading = button('', () => visit(place), 'cell-title')
  const title = titleOf(key)
  heading.setAttribute('aria-label', title)
  heading.dataset.measure = key
  if (!area) heading.dataset.child = key
  const tint = link ? types[link.kind][1] : colors[group]
  root.style.setProperty('--tone', tint)
  const headingText = element('strong')
  const detail = element('small')
  const info = element('code')
  if (link)
    detail.textContent =
      (link.kind === 'integrations' ? '↔ ' : link.incoming ? '← ' : '→ ') +
      types[link.kind][0]
  for (const chunk of title.split(/(?<=[a-z/])(?=[A-Z])|(?<=\/)/)) {
    if (headingText.firstChild)
      headingText.append(document.createElement('wbr'))
    headingText.append(chunk)
  }
  heading.append(detail, headingText, info)
  const svg = lines(place)
  const stars = children(place).map((child) => {
    const star = button('', () => visit(child), 'seed')
    star.setAttribute('aria-label', titleOf(child.key))
    star.dataset.measure = child.key
    star.style.left = child.x * 100 + '%'
    star.style.top = child.y * 100 + '%'
    if (child.link) star.style.color = types[child.link.kind][1]
    return star
  })
  const summary = element('p', '', 'leaf-summary')
  root.append(svg, ...stars, heading, summary)
  return { root, svg, heading, info, summary, detail, title, stars }
}

export function scene(visit: (p: Place) => void) {
  const host = get('universe'),
    map = get('map')
  const cards = new Map<Place, ReturnType<typeof tile>>()
  const nodes = children(world).map((p) =>
    map.querySelector<HTMLButtonElement>(
      '[data-node="' + layerFor(p.key) + '"]',
    )!,
  )
  return function paint(
    scope: Place,
    rect: Box,
    w: number,
    h: number,
    selection?: Selection,
    fx = w / 2,
    fy = h / 2,
  ) {
    const keep = new Set<Place>()
    const path = new Set(selection ? ancestors(selection.place) : [])
    let candidate = scope
    // Keep the overview legible on wide displays. Use the same blend for
    // both representations so resizing never changes an anchor.
    const transitionStart = Math.max(1.08, Math.min(w / width, h / height))
    const blend = fade(rect.w / width, transitionStart, transitionStart + 0.6)
    const overview =
      scope === world && rect.w < width * Math.max(6, transitionStart + 1)
    map.hidden = !overview
    if (overview) {
      const k = rect.w / width
      map.style.transform = `translate(${rect.x - rect.w / 2}px,${rect.y - rect.h / 2}px) scale(${k})`
      map.style.setProperty('--blend', String(1 - blend))
      map.style.setProperty('--wire-fade', String(1 - fade(k, 2, 6)))
      map.inert = blend >= 0.5
    }
    function labelOpacity(parentWidth: number, nodeWidth: number) {
      return (
        fade(parentWidth, Math.min(430, w * 0.7), Math.min(545, w * 0.9)) *
        fade(nodeWidth, 45, 87)
      )
    }
    function walk(
      place: Place,
      r: Box,
      opacity: number,
      dim: boolean,
      depth: number,
    ) {
      if (
        r.x + r.w / 2 < 0 ||
        r.x - r.w / 2 > w ||
        r.y + r.h / 2 < 0 ||
        r.y - r.h / 2 > h ||
        r.w < 10
      )
        return
      const root = place === world,
        area = place.parent === world
      // A distant branch needs only its interactive endpoints. The full label
      // replaces the point at the same coordinate once there is room.
      const amountFor = (child: Place) => labelOpacity(r.w, r.w * child.w)
      const focused = selection?.place === place
      const threshold = Math.min(
        area ? 405 : 508,
        w * 0.82,
        h * 0.77 * place.aspect,
      )
      const reveal = root
        ? 1
        : fade(r.w, Math.min(112, threshold * 0.5), threshold) ** 0.76
      const contains =
        Math.abs(r.x - fx) <= r.w / 2 && Math.abs(r.y - fy) <= r.h / 2
      if (!root && contains && r.w >= threshold) candidate = place
      const list = children(place)
      function enabled(p: Place) {
        if (!bundle.visible.has(p.key)) return false
        return !p.link || !focused || matches(p.link, selection)
      }
      if (!root && (r.w < Math.max(w, h) * 5 || contains)) {
        keep.add(place)
        let card = cards.get(place)
        if (!card) {
          card = tile(place, visit)
          host.append(card.root)
          cards.set(place, card)
        }
        const {
          root: el,
          svg,
          heading,
          info,
          summary,
          detail,
          title,
          stars,
        } = card
        const ancestor = path.has(place) && !focused
        const emphasis = dim ? 0.23 : ancestor ? 0.45 : 1
        const large = r.w > Math.max(w, h) * 5
        Object.assign(el.style, {
          left: r.x + 'px',
          top: r.y + 'px',
          width: (large ? w : r.w) + 'px',
          height: (large ? h : r.h) + 'px',
          opacity: String(opacity * emphasis),
          zIndex: String(depth),
        })
        el.classList.toggle('selected', focused)
        const amount = area ? 1 : labelOpacity(r.w / place.w, r.w)
        const expansion = fade(r.w, threshold * 0.32, threshold)
        const labelWidth = Math.min(350, r.w * (0.99 - 0.625 * expansion))
        const label = Math.max(
          10,
          Math.min(23, 11 + r.w * 0.013, (labelWidth * 1.51) / title.length),
        )
        heading.style.width = labelWidth + 'px'
        heading.style.opacity = String(amount)
        heading.style.fontSize = label + 'px'

        heading.disabled = opacity * amount < 0.38 || r.w < 55
        info.hidden = r.w < 134
        const value = cost(place.key)
        if (info.textContent !== value) info.textContent = value
        detail.hidden = r.w < 166 || (!list.length && !place.link)
        svg.style.opacity = String(large ? 0 : reveal * (ancestor ? 0.28 : 1))
        let count = 0
        list.forEach((p, i) => {
          const visible = enabled(p)
          if (visible) count++
          const link = svg.children[i]!
          link.classList.toggle('excluded', !visible)
          const star = stars[i]!
          const alpha = visible && !large ? reveal * (1 - amountFor(p)) : 0
          star.hidden = alpha <= 0.01
          if (!star.hidden) {
            star.style.opacity = String(alpha)
            star.disabled = alpha * opacity < 0.17
          }
        })
        if (!place.link) {
          const unit = area
            ? 'package'
            : isPackage(place.key)
              ? 'method'
              : 'link'
          const label = count + ' ' + unit + (count === 1 ? '' : 's')
          if (detail.textContent !== label) detail.textContent = label
        }
        const empty = focused && list.length && !count
        summary.hidden = !empty
        if (empty) summary.textContent = 'No links match these filters.'
      }
      if (reveal <= 0 || opacity < 0.025) return
      list.forEach((child, i) => {
        if (!enabled(child) || (!root && amountFor(child) <= 0)) return
        let alpha = opacity * reveal
        const muted =
          dim ||
          ((root || path.has(place)) &&
            !focused &&
            !!selection &&
            !path.has(child))
        if (root) {
          const node = nodes[i]!
          node.setAttribute('aria-expanded', String(path.has(child)))
          alpha *= blend
          if (node.disabled || !alpha) return
        }
        if (alpha > 0.025)
          walk(child, inside(r, child), alpha, muted, depth + 1)
      })
    }
    walk(scope, rect, 1, false, 0)
    for (const [p, card] of cards)
      if (!keep.has(p)) {
        card.root.remove()
        cards.delete(p)
      }
    return candidate
  }
}
