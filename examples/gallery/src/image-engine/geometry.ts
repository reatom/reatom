import type { Size } from './decodePolicy'
import { type Aspect, type Crop, type Edits, sameCrop } from './edits'

export type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'
const full: Crop = { x: 0, y: 0, width: 1, height: 1 }
const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value))

export function frameSize(edits: Edits, source: Size): Size {
  return edits.turns % 2
    ? { width: source.height, height: source.width }
    : source
}

function inverseRotation(angle: number, { width, height }: Size) {
  const radians = (angle * Math.PI) / 180
  const cos = Math.cos(radians)
  const sin = Math.sin(radians)
  return (x: number, y: number) => ({
    x: 0.5 + cos * (x - 0.5) + (sin * (y - 0.5) * height) / width,
    y: 0.5 + cos * (y - 0.5) - (sin * (x - 0.5) * width) / height,
  })
}

const corners = ({ x, y, width, height }: Crop) =>
  [
    [x, y],
    [x + width, y],
    [x, y + height],
    [x + width, y + height],
  ] as const

/**
 * A RAW photo can change its shape, from the preview of the camera to the
 * developed photo. The chosen ratio stays, and the crop shrinks to it.
 */
function lockedCrop(edits: Edits, frame: Size): Crop {
  const crop = edits.crop ?? full
  if (!edits.crop || edits.aspect === 'Free') return crop
  const ratio = aspectRatio(edits, frame)
  const width = Math.min(crop.width, crop.height * ratio)
  const height = Math.min(crop.height, crop.width / ratio)
  if (width > crop.width - 1e-9 && height > crop.height - 1e-9) return crop
  return {
    x: crop.x + (crop.width - width) / 2,
    y: crop.y + (crop.height - height) / 2,
    width,
    height,
  }
}

/** Keep the requested rectangle intact so resetting the angle restores it. */
export function effectiveCrop(edits: Edits, source: Size): Crop {
  const crop = lockedCrop(edits, frameSize(edits, source))
  if (!edits.angle) return crop
  const unrotate = inverseRotation(edits.angle, frameSize(edits, source))
  let radius = 0.5
  for (const [x, y] of corners(crop)) {
    const point = unrotate(x, y)
    radius = Math.max(radius, Math.abs(point.x - 0.5), Math.abs(point.y - 0.5))
  }
  if (radius === 0.5) return crop
  const scale = 0.5 / radius
  return {
    x: 0.5 + (crop.x - 0.5) * scale,
    y: 0.5 + (crop.y - 0.5) * scale,
    width: crop.width * scale,
    height: crop.height * scale,
  }
}

export function editedSize(edits: Edits, source: Size): Size {
  const frame = frameSize(edits, source)
  const crop = effectiveCrop(edits, source)
  return {
    width: Math.max(1, Math.round(frame.width * crop.width)),
    height: Math.max(1, Math.round(frame.height * crop.height)),
  }
}

/** Both spaces use top-left origins and normalized coordinates. */
export function sourcePoint(
  edits: Edits,
  source: Size,
  u: number,
  v: number,
  wholeFrame = false,
) {
  const crop = wholeFrame ? full : effectiveCrop(edits, source)
  const unrotate = inverseRotation(edits.angle, frameSize(edits, source))
  let { x, y } = unrotate(crop.x + u * crop.width, crop.y + v * crop.height)
  if (edits.flip) x = 1 - x
  for (let i = 0; i < edits.turns; i++) [x, y] = [y, 1 - x]
  return { x, y }
}

export function turn(edits: Edits, direction: 1 | -1): Edits {
  const { crop, aspect } = edits
  const turns = (edits.turns + 4 + (edits.flip ? -direction : direction)) % 4
  const swapped =
    aspect === 'Original' || aspect === 'Free' || aspect === '1:1'
      ? edits.swapped
      : !edits.swapped
  if (!crop) return { ...edits, turns, swapped }
  const { x, y, width, height } = crop
  return {
    ...edits,
    turns,
    swapped,
    crop: {
      x: direction === 1 ? 1 - y - height : y,
      y: direction === 1 ? x : 1 - x - width,
      width: height,
      height: width,
    },
  }
}

export function flip(edits: Edits): Edits {
  const { crop } = edits
  return {
    ...edits,
    flip: !edits.flip,
    angle: -edits.angle,
    crop: crop && { ...crop, x: 1 - crop.x - crop.width },
  }
}

function aspectRatio({ aspect, swapped }: Edits, frame: Size) {
  const original = frame.width / frame.height
  const [w, h] = aspect.split(':').map(Number)
  const ratio = aspect === 'Original' ? original : w / h
  return (swapped ? 1 / ratio : ratio) / original
}

function fitAspect(edits: Edits, source: Size): Edits {
  if (edits.aspect === 'Free') return edits
  const ratio = aspectRatio(edits, frameSize(edits, source))
  const width = Math.min(1, ratio)
  const height = Math.min(1, 1 / ratio)
  const crop = edits.crop ?? full
  const x = clamp(crop.x + (crop.width - width) / 2, 0, 1 - width)
  const y = clamp(crop.y + (crop.height - height) / 2, 0, 1 - height)
  return {
    ...edits,
    crop: width === 1 && height === 1 ? null : { x, y, width, height },
  }
}

export function chooseAspect(edits: Edits, source: Size, aspect: Aspect) {
  return fitAspect({ ...edits, aspect, swapped: false }, source)
}

export function swapAspect(edits: Edits, source: Size) {
  if (edits.aspect === 'Free' || edits.aspect === '1:1') return edits
  return fitAspect({ ...edits, swapped: !edits.swapped }, source)
}

// Stop at the first contact with the rotated photo. Shrinking about the
// centre during a drag would move the edge opposite the active handle.
function drag(edits: Edits, frame: Size, start: Crop, next: Crop): Edits {
  if (sameCrop(start, next)) return edits
  if (!edits.angle) return { ...edits, crop: next }
  const unrotate = inverseRotation(edits.angle, frame)
  const from = corners(start)
  let t = 1
  for (const [i, [x, y]] of corners(next).entries()) {
    const a = unrotate(...from[i])
    const b = unrotate(x, y)
    for (const axis of ['x', 'y'] as const) {
      const end = b[axis]
      const begin = a[axis]
      if (end > 1 + 1e-12 || end < -1e-12)
        t = Math.min(t, ((end > 1 ? 1 : 0) - begin) / (end - begin))
    }
  }
  if (t <= 1e-12) return edits
  return {
    ...edits,
    crop: {
      x: start.x + (next.x - start.x) * t,
      y: start.y + (next.y - start.y) * t,
      width: start.width + (next.width - start.width) * t,
      height: start.height + (next.height - start.height) * t,
    },
  }
}

/** Each axis stops on its own, so the frame slides along a tilted border. */
export function moveCrop(edits: Edits, source: Size, dx: number, dy: number) {
  return moveAxis(moveAxis(edits, source, dx, 0), source, 0, dy)
}

function moveAxis(edits: Edits, source: Size, dx: number, dy: number) {
  const start = effectiveCrop(edits, source)
  const x = clamp(start.x + dx, 0, 1 - start.width)
  const y = clamp(start.y + dy, 0, 1 - start.height)
  return drag(edits, frameSize(edits, source), start, { ...start, x, y })
}

export function resizeCrop(
  edits: Edits,
  source: Size,
  handle: Handle,
  dx: number,
  dy: number,
) {
  const frame = frameSize(edits, source)
  const start = effectiveCrop(edits, source)
  const sx = handle.includes('w') ? -1 : handle.includes('e') ? 1 : 0
  const sy = handle.includes('n') ? -1 : handle.includes('s') ? 1 : 0
  const anchorX = start.x + (start.width * (1 - sx)) / 2
  const anchorY = start.y + (start.height * (1 - sy)) / 2
  const limit = (anchor: number, side: number) =>
    side < 0 ? anchor : side > 0 ? 1 - anchor : 2 * Math.min(anchor, 1 - anchor)
  const maxW = limit(anchorX, sx)
  const maxH = limit(anchorY, sy)
  const minW = Math.min(16 / frame.width, start.width)
  const minH = Math.min(16 / frame.height, start.height)
  let width = start.width + dx * sx
  let height = start.height + dy * sy
  if (edits.aspect === 'Free') {
    width = clamp(width, minW, maxW)
    height = clamp(height, minH, maxH)
  } else {
    const ratio = aspectRatio(edits, frame)
    // Project the pointer onto the diagonal in pixel space for corners.
    const slope = (ratio * frame.width) / frame.height
    const desired = !sx
      ? height
      : !sy
        ? width / ratio
        : (height + (width / ratio) * slope * slope) / (1 + slope * slope)
    const maximum = Math.min(maxH, maxW / ratio)
    height = clamp(
      desired,
      Math.min(maximum, Math.max(minH, minW / ratio)),
      maximum,
    )
    width = height * ratio
  }
  return drag(edits, frame, start, {
    x: anchorX - (width * (1 - sx)) / 2,
    y: anchorY - (height * (1 - sy)) / 2,
    width,
    height,
  })
}
