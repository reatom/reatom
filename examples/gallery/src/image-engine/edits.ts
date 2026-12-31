export const ADJUSTMENTS = [
  'exposure',
  'contrast',
  'highlights',
  'shadows',
  'temperature',
  'saturation',
] as const

export type Adjustment = (typeof ADJUSTMENTS)[number]

/** Every adjustment goes from -100 to 100, and 0 changes nothing. */
export type Edits = Readonly<Record<Adjustment, number>>

export const noEdits: Edits = {
  exposure: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  temperature: 0,
  saturation: 0,
}

export function sameEdits(a: Edits | null, b: Edits | null) {
  return JSON.stringify(a ?? noEdits) === JSON.stringify(b ?? noEdits)
}

/** Keeps one form for "no edits", and ignores what a stored recipe got wrong. */
export function normalizeEdits(value: Partial<Edits> | null): Edits | null {
  const edits = { ...noEdits }
  for (const name of ADJUSTMENTS) {
    const amount = Number(value?.[name])
    if (Number.isFinite(amount))
      edits[name] = Math.min(100, Math.max(-100, amount))
  }
  return sameEdits(edits, null) ? null : edits
}
