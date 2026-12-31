import type { NodeId } from './catalog'
import { layerOf } from './layers'
import { height, ids, points, width } from './map'
import { scene, type Selection } from './scene'
import {
  ancestors,
  children,
  inside,
  outside,
  world,
  type Box,
  type Place,
} from './space'
import { get } from './ui'

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v))
export function mapCamera(
  view: HTMLElement,
  current: () => Selection | undefined,
  select: (p: Place) => void,
  hideTip: () => void,
) {
  const scale = get('scale'),
    minus = get('minus'),
    bounds = get('bounds')
  const paint = scene(visit)
  let w = view.clientWidth,
    h = view.clientHeight
  // The viewport is fixed throughout a gesture. Never read geometry after
  // writing the projected nodes in the same frame.
  let boundsRect = view.getBoundingClientRect()
  let inset = view.offsetTop
  let scope = world,
    rect: Box = { x: w / 2, y: h / 2, w: width, h: height }
  let candidate = world,
    flight = 0,
    settle = 0
  const fit = () =>
    Math.max(
      0.05,
      Math.min((w - 24) / width, (h - (inset ? 12 : 110)) / height),
    )
  function covers(r: Box) {
    return (
      r.w / 2 >= Math.max(r.x, w - r.x) && r.h / 2 >= Math.max(r.y, h - r.y)
    )
  }
  function repaint(fx = w / 2, fy = h / 2) {
    // Rebase at a containing branch before the coordinates of the entire
    // universe become large. Crossing a boundary has no effect on projection.
    while (scope.parent && !covers(rect)) {
      rect = outside(rect, scope)
      scope = scope.parent
    }
    while (covers(rect)) {
      const child = children(scope).find((c) => covers(inside(rect, c)))
      if (!child) break
      rect = inside(rect, child)
      scope = child
    }
    candidate = paint(scope, rect, w, h, current(), fx, fy)
    let log = Math.log10(rect.w / (width * fit()))
    let bx = 0.5 - rect.x / rect.w,
      by = 0.5 - rect.y / rect.h,
      bw = w / rect.w,
      bh = h / rect.h
    for (let p = scope; p.parent; p = p.parent) {
      log -= Math.log10(p.w)
      bx = p.x + (bx - 0.5) * p.w
      by = p.y + (by - 0.5) * p.h
      bw *= p.w
      bh *= p.h
    }
    const scaleLabel =
      log < 3
        ? Number((10 ** log).toFixed(log < 1 ? 1 : 0)) + '×'
        : '10^' + log.toFixed(1)
    if (scale.textContent !== scaleLabel) scale.textContent = scaleLabel
    minus.toggleAttribute('disabled', log < 0.00001)
    bounds.setAttribute('x', String(width * bx))
    bounds.setAttribute('y', String(height * by))
    bounds.setAttribute('width', String(width * bw))
    bounds.setAttribute('height', String(height * bh))
    view.classList.toggle('deep', log > 0.24)
  }
  let inputFrame = 0
  let pivotX = 0,
    pivotY = 0
  function moving(on: boolean) {
    view.classList.toggle('moving', on)
  }
  function stop() {
    cancelAnimationFrame(inputFrame)
    inputFrame = 0
    cancelAnimationFrame(flight)
    clearTimeout(settle)
    hideTip()
  }
  function manual(fx: number, fy: number) {
    // Compose every delta in adjust(), including changes of pivot. Only the
    // last projection needs to reach the DOM this frame.
    pivotX = fx
    pivotY = fy
    if (inputFrame) return
    moving(true)
    inputFrame = requestAnimationFrame(() => {
      inputFrame = 0
      repaint(pivotX, pivotY)
      settle = window.setTimeout(() => {
        moving(false)
        if (candidate !== (current()?.place ?? world)) select(candidate)
      }, 110)
    })
  }
  // Project through the closest common ancestor, including repeated API links.
  function project(target: Place) {
    const path = ancestors(target)
    let r = rect,
      p = scope
    while (p.parent && !path.includes(p)) {
      r = outside(r, p)
      p = p.parent
    }
    return path.slice(path.indexOf(p) + 1).reduce(inside, r)
  }
  function fly(target: Place, to: Box) {
    stop()
    moving(true)
    const from = project(target),
      ratio = to.w / from.w
    const start = performance.now()
    const duration = clamp(280 + Math.abs(Math.log(ratio)) * 110, 340, 960)
    function tick(now: number) {
      const t = clamp((now - start) / duration, 0, 1)
      const progress = t * t * (3 - 2 * t)
      const k = ratio ** progress
      const f = Math.abs(ratio - 1) < 0.00001 ? progress : (k - 1) / (ratio - 1)
      scope = target
      rect =
        t === 1
          ? to
          : {
              x: from.x + (to.x - from.x) * f,
              y: from.y + (to.y - from.y) * f,
              w: from.w * k,
              h: from.h * k,
            }
      repaint()
      if (t < 1) flight = requestAnimationFrame(tick)
      else moving(false)
    }
    if (
      document.documentElement.hasAttribute('data-still') ||
      ratio < 1e-8 ||
      ratio > 1e8
    )
      tick(start + duration + 1)
    else flight = requestAnimationFrame(tick)
  }
  function focus(p: Place) {
    if (p === world) return frame()
    const size = Math.min(
      w * (w < 600 ? 0.98 : 0.93),
      Math.max(150, h - (inset ? 15 : 100)) * p.aspect,
    )
    fly(p, { x: w / 2, y: h / 2, w: size, h: size / p.aspect })
  }
  function visit(place: Place) {
    select(place)
    focus(place)
  }
  function frame(nodes: NodeId[] = ids, focus?: NodeId) {
    const full = nodes === ids || !nodes.length
    const xs = nodes.map((id) => points[layerOf(id)][0]),
      ys = nodes.map((id) => points[layerOf(id)][1])
    const left = Math.min(...xs) - 106,
      right = Math.max(...xs) + 106,
      top = Math.min(...ys) - 76,
      bottom = Math.max(...ys) + 76
    const k = full
      ? fit()
      : clamp(
          Math.min((w - 30) / (right - left), (h - 110) / (bottom - top)),
          fit(),
          1.42,
        )
    let x = full ? width / 2 : (left + right) / 2,
      y = full ? height / 2 : (top + bottom) / 2
    if (focus) {
      const [fx, fy] = points[layerOf(focus)]
      const dx = Math.max(0, w / 2 / k - 105),
        dy = Math.max(0, (h / 2 - 50) / k - 80)
      x = clamp(x, fx - dx, fx + dx)
      y = clamp(y, fy - dy, fy + dy)
    }
    fly(world, {
      x: w / 2 + (width / 2 - x) * k,
      y: h / 2 + (height / 2 - y) * k,
      w: width * k,
      h: height * k,
    })
  }
  function adjust(factor: number, x = w / 2, y = h / 2, dx = 0, dy = 0) {
    if (!inputFrame) stop()
    const k =
      scope === world ? Math.max((fit() * width) / rect.w, factor) : factor
    rect = {
      x: x + (rect.x - x) * k + dx,
      y: y + (rect.y - y) * k + dy,
      w: rect.w * k,
      h: rect.h * k,
    }
    if (scope === world) {
      rect.x = clamp(rect.x, 60 - rect.w / 2, w + rect.w / 2 - 60)
      rect.y = clamp(rect.y, 60 - rect.h / 2, h + rect.h / 2 - 60)
    }
    manual(factor === 1 ? w / 2 : x + dx, factor === 1 ? h / 2 : y + dy)
  }
  get('minimap').onclick = (e) => {
    const box = get('minimap').querySelector('svg')!.getBoundingClientRect()
    const x = e.detail
      ? (e.clientX - box.left) / box.width
      : points.core[0] / width
    const y = e.detail
      ? (e.clientY - box.top) / box.height
      : points.core[1] / height
    const k = scope === world ? Math.min(rect.w / width, 3) : 3
    fly(world, {
      x: w / 2 + (0.5 - x) * width * k,
      y: h / 2 + (0.5 - y) * height * k,
      w: width * k,
      h: height * k,
    })
    select(world)
  }
  get('plus').onclick = () => adjust(1.5)
  minus.onclick = () => adjust(1 / 1.5)
  get('fit').onclick = () => visit(world)
  view.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      const box = boundsRect
      const delta =
        e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? h : 1)
      adjust(
        Math.exp(-clamp(delta * (e.ctrlKey ? 0.012 : 0.0028), -0.56, 0.56)),
        e.clientX - box.left,
        e.clientY - box.top,
      )
    },
    { passive: false },
  )
  const fingers = new Map<number, PointerEvent>()
  let dragged = false
  function gesture() {
    const [a, b] = Array.from(fingers.values()) as [PointerEvent, PointerEvent?]
    if (!b) return { x: a.clientX, y: a.clientY, d: 1 }
    return {
      x: (a.clientX + b.clientX) / 2,
      y: (a.clientY + b.clientY) / 2,
      d: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
    }
  }
  view.onpointerdown = (e) => {
    if (e.button !== 0 || fingers.size === 2) return
    fingers.set(e.pointerId, e)
    dragged = fingers.size > 1
    // Capture on the viewport once dragging starts. Projected labels can be
    // culled during a pinch, but the viewport stays mounted.
    if (dragged) for (const id of fingers.keys()) view.setPointerCapture(id)
  }
  view.onpointermove = (e) => {
    if (!fingers.has(e.pointerId)) return
    const before = gesture()
    if (!dragged && Math.hypot(e.clientX - before.x, e.clientY - before.y) < 4)
      return
    if (!dragged) view.setPointerCapture(e.pointerId)
    dragged = true
    view.classList.add('dragging')
    fingers.set(e.pointerId, e)
    const next = gesture(),
      b = boundsRect
    adjust(
      next.d / before.d,
      before.x - b.left,
      before.y - b.top,
      next.x - before.x,
      next.y - before.y,
    )
  }
  view.onpointerup = view.onpointercancel = (e) => {
    fingers.delete(e.pointerId)
    if (!fingers.size) view.classList.remove('dragging')
  }
  view.addEventListener(
    'click',
    (e) => {
      if (dragged && e.detail) e.stopImmediatePropagation()
    },
    true,
  )
  function resize() {
    boundsRect = view.getBoundingClientRect()
    if (
      w === view.clientWidth &&
      h === view.clientHeight &&
      inset === view.offsetTop
    )
      return
    const k = fit()
    const x = rect.x - w / 2,
      y = rect.y - h / 2
    w = view.clientWidth
    h = view.clientHeight
    inset = view.offsetTop
    stop()
    moving(false)
    const ratio = fit() / k
    rect = {
      x: w / 2 + x * ratio,
      y: h / 2 + y * ratio,
      w: rect.w * ratio,
      h: rect.h * ratio,
    }
    repaint()
  }
  new ResizeObserver(resize).observe(view)
  window.addEventListener('resize', resize)
  window.addEventListener('scroll', resize, { passive: true })
  return Object.assign(frame, { focus, repaint })
}
