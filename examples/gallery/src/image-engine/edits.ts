export const ADJUSTMENTS = [
  'exposure',
  'contrast',
  'highlights',
  'shadows',
  'temperature',
  'saturation',
] as const

export type Adjustment = (typeof ADJUSTMENTS)[number]

export const ASPECTS = [
  'Free',
  'Original',
  '1:1',
  '4:3',
  '3:2',
  '16:9',
] as const
export type Aspect = (typeof ASPECTS)[number]

/** Fractions of the turned frame, before straightening trims empty corners. */
export type Crop = Readonly<{
  x: number
  y: number
  width: number
  height: number
}>

/** Every adjustment goes from -100 to 100, and 0 changes nothing. */
export type Edits = Readonly<
  Record<Adjustment, number> & {
    turns: number
    flip: boolean
    angle: number
    crop: Crop | null
    aspect: Aspect
    swapped: boolean
    /** The orientation setting that the geometry was made with. */
    ignoreExif: boolean
  }
>

export const noEdits: Edits = {
  exposure: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  temperature: 0,
  saturation: 0,
  turns: 0,
  flip: false,
  angle: 0,
  crop: null,
  aspect: 'Free',
  swapped: false,
  ignoreExif: false,
}

export const hasGeometry = ({ turns, flip, angle, crop }: Edits) =>
  turns !== 0 || flip || angle !== 0 || crop !== null

export function sameEdits(a: Edits | null, b: Edits | null) {
  const left = a ?? noEdits
  const right = b ?? noEdits
  if (
    !ADJUSTMENTS.every((name) => left[name] === right[name]) ||
    left.turns !== right.turns ||
    left.flip !== right.flip ||
    left.angle !== right.angle ||
    left.aspect !== right.aspect ||
    left.swapped !== right.swapped ||
    left.ignoreExif !== right.ignoreExif
  )
    return false
  return sameCrop(left.crop, right.crop)
}

// Reflecting a fractional edge twice or projecting a handle back to its
// starting point can lose the last bit.
export function sameCrop(left: Crop | null, right: Crop | null) {
  if (!left || !right) return left === right
  return (
    Math.abs(left.x - right.x) < 1e-12 &&
    Math.abs(left.y - right.y) < 1e-12 &&
    Math.abs(left.width - right.width) < 1e-12 &&
    Math.abs(left.height - right.height) < 1e-12
  )
}

function normalizeCrop(crop: Crop | null | undefined): Crop | null {
  if (!crop) return null
  const { x, y, width, height } = crop
  if (
    ![x, y, width, height].every(Number.isFinite) ||
    x < -1e-12 ||
    y < -1e-12 ||
    width <= 0 ||
    height <= 0 ||
    x + width > 1 + 1e-12 ||
    y + height > 1 + 1e-12 ||
    (width >= 1 && height >= 1)
  )
    return null
  return {
    x: Math.max(0, x),
    y: Math.max(0, y),
    width: Math.min(width, 1),
    height: Math.min(height, 1),
  }
}

/** Keeps one form for "no edits", and ignores what a stored recipe got wrong. */
export function normalizeEdits(value: Partial<Edits> | null): Edits | null {
  const edits = { ...noEdits }
  for (const name of ADJUSTMENTS) {
    const amount = value?.[name] ?? 0
    if (Number.isFinite(amount))
      edits[name] = Math.min(100, Math.max(-100, amount))
  }
  if (value) {
    const { turns = 0, angle = 0, aspect = 'Free' } = value
    if (Number.isInteger(turns) && turns >= 0 && turns < 4) edits.turns = turns
    if (Number.isFinite(angle)) edits.angle = Math.max(-45, Math.min(45, angle))
    edits.flip = value.flip === true
    edits.crop = normalizeCrop(value.crop)
    if (edits.crop && ASPECTS.includes(aspect)) {
      edits.aspect = aspect
      edits.swapped =
        aspect !== 'Free' && aspect !== '1:1' && value.swapped === true
    }
    edits.ignoreExif = value.ignoreExif === true && hasGeometry(edits)
  }
  return sameEdits(edits, null) ? null : edits
}
