import type { Block, End, Level, Vec } from '../rules.ts'

/** Blocks in a line. */
export const row = (
  a: Vec,
  b: Vec,
  type: Block['type'] = 'p',
  more: Partial<Block> = {},
): Block[] => {
  const n = Math.max(...a.map((x, i) => Math.abs(b[i] - x)))
  return Array.from({ length: n + 1 }, (_, i) => ({
    at: a.map((x, k) => x + (n ? ((b[k] - x) / n) * i : 0)) as unknown as Vec,
    type,
    ...more,
  }))
}
export const one = (
  at: Vec,
  type: Block['type'] = 'p',
  more: Partial<Block> = {},
): Block[] => [{ at, type, ...more }]

export const stone = (
  id: string,
  at: Vec,
  out: End['out'],
  more: Partial<End> = {},
): End => ({ id, at, out, way: 'stone', ...more })
export const water = (
  id: string,
  at: Vec,
  out: End['out'],
  more: Partial<End> = {},
): End => ({ id, at, out, way: 'water', ...more })

export const level = (
  id: string,
  {
    blocks,
    ...rest
  }: Omit<Level, 'id' | 'blocks' | 'parts' | 'ends'> & {
    blocks: Block[][]
    parts?: Level['parts']
    ends?: End[]
  },
): Level => ({ id, parts: {}, ends: [], ...rest, blocks: blocks.flat() })
