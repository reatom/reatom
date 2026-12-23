import type { Tone } from '../palettes'

export function mix(a: string, b: string, t: number) {
  const channel = (i: number) => {
    const from = parseInt(a.slice(i, i + 2), 16)
    const to = parseInt(b.slice(i, i + 2), 16)
    return Math.round(from + (to - from) * t)
      .toString(16)
      .padStart(2, '0')
  }
  return `#${channel(1)}${channel(3)}${channel(5)}`
}

export const flat = (color: string): Tone => [color, color, color]

/** One color as three shades, for small objects that have no own triple. */
export const solid = (color: string): Tone => [
  mix(color, '#ffffff', 0.18),
  color,
  mix(color, '#1b1024', 0.28),
]
