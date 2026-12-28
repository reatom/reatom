import { describe, expect, test } from 'vitest'

import { type Edits, noEdits, normalizeEdits, sameEdits } from './edits'
import {
  chooseAspect,
  editedSize,
  effectiveCrop,
  flip,
  frameSize,
  moveCrop,
  resizeCrop,
  sourcePoint,
  swapAspect,
  turn,
  type Handle,
} from './geometry'

const size = { width: 1200, height: 800 }
const crop = { x: 0.15, y: 0.24, width: 0.4, height: 0.3 }

test('loads earlier recipes and discards invalid geometry and empty edits', () => {
  expect(normalizeEdits({ contrast: 10 })).toEqual({ ...noEdits, contrast: 10 })
  expect(
    normalizeEdits({
      turns: 9,
      flip: 1,
      angle: NaN,
      aspect: '42',
      crop: { ...crop, x: 0.92 },
    } as unknown as Edits),
  ).toBeNull()
  expect(normalizeEdits({ angle: 100 })?.angle).toBe(45)
  expect(normalizeEdits({ crop: { ...crop, height: -1 } })).toBeNull()
  expect(
    normalizeEdits({
      crop: { x: 0, y: 0, width: 1, height: 1 },
      aspect: 'Original',
    }),
  ).toBeNull()
  expect(normalizeEdits({ crop, angle: 2, turns: 3, aspect: '1:1' })).toEqual({
    ...noEdits,
    crop,
    angle: 2,
    turns: 3,
    aspect: '1:1',
  })
})

test('turns the visible image left even after a flip', () => {
  const edited = turn(flip(noEdits), -1)
  expect(editedSize(edited, size)).toEqual({ width: 800, height: 1200 })
  expect(sourcePoint(edited, size, 0, 0)).toEqual({ x: 0, y: 0 })
  expect(sourcePoint(edited, size, 1, 0)).toEqual({ x: 0, y: 1 })
})

test('straightening a square by 45 degrees inscribes a smaller square and preserves the requested crop', () => {
  const edited = { ...noEdits, angle: 45 }
  expect(editedSize(edited, { width: 1000, height: 1000 })).toEqual({
    width: 707,
    height: 707,
  })
  expect(effectiveCrop({ ...edited, crop, angle: 0 }, size)).toEqual(crop)
})

test('rotated and flipped crops contain the same pixels and no empty corners', () => {
  let seed = 128
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 300; i++) {
    const source = {
      width: 10 + Math.floor(random() * 8000),
      height: 10 + Math.floor(random() * 8000),
    }
    const width = random()
    const height = random()
    const edits = {
      ...noEdits,
      turns: i % 4,
      flip: i % 3 === 0,
      angle: random() * 90 - 45,
      crop:
        i % 5 === 0
          ? null
          : {
              x: random() * (1 - width),
              y: random() * (1 - height),
              width,
              height,
            },
    }
    const right = turn(edits, 1)
    expect(sameEdits(turn(turn(turn(right, 1), 1), 1), edits)).toBe(true)
    expect(sameEdits(flip(flip(edits)), edits)).toBe(true)
    for (const x of [0, 1])
      for (const y of [0, 1]) {
        const point = sourcePoint(edits, source, x, y)
        for (const axis of ['x', 'y'] as const) {
          expect(point[axis]).toBeGreaterThanOrEqual(-1e-10)
          expect(point[axis]).toBeLessThanOrEqual(1 + 1e-10)
          expect(sourcePoint(right, source, 1 - y, x)[axis]).toBeCloseTo(
            point[axis],
            9,
          )
          expect(sourcePoint(flip(edits), source, 1 - x, y)[axis]).toBeCloseTo(
            point[axis],
            9,
          )
        }
      }
  }
})

describe('framing', () => {
  test('fits ratios in pixels and swaps sides', () => {
    const wide = chooseAspect(noEdits, size, '16:9')
    expect(editedSize(wide, size)).toEqual({ width: 1200, height: 675 })
    expect(editedSize(swapAspect(wide, size), size)).toEqual({
      width: 450,
      height: 800,
    })
    expect(
      editedSize(chooseAspect(turn(noEdits, 1), size, 'Original'), size),
    ).toEqual(frameSize(turn(noEdits, 1), size))
    expect(chooseAspect(wide, size, 'Free').crop).toEqual(wide.crop)
  })
  test('dragging a handle back to its start keeps the requested crop', () => {
    for (const aspect of ['Free', '4:3', '16:9', 'Original'] as const) {
      const requested = chooseAspect({ ...noEdits, angle: 27 }, size, aspect)
      for (const handle of ['w', 'ne', 'se', 'n'] as const) {
        expect(
          sameEdits(resizeCrop(requested, size, handle, 0, 0), requested),
        ).toBe(true)
      }
    }
  })
  test('moves in frame fractions and stops at the edges', () => {
    expect(moveCrop({ ...noEdits, crop }, size, 2, -2).crop).toEqual({
      ...crop,
      x: 0.6,
      y: 0,
    })
  })
  test('resizes a straightened crop from its visible edge without moving the opposite edge', () => {
    const edits = { ...noEdits, angle: 30 }
    const start = effectiveCrop(edits, size)
    const result = effectiveCrop(resizeCrop(edits, size, 'w', 0.1, 0), size)
    expect(result.x).toBeCloseTo(start.x + 0.1)
    expect(result.width).toBeCloseTo(start.width - 0.1)
  })
  for (const handle of [
    'nw',
    'n',
    'ne',
    'e',
    'se',
    's',
    'sw',
    'w',
  ] as Handle[]) {
    test('resizes from ' + handle + ' with a minimum and a ratio lock', () => {
      const dx = handle.includes('w') ? 2 : handle.includes('e') ? -2 : 0
      const dy = handle.includes('n') ? 2 : handle.includes('s') ? -2 : 0
      const free = resizeCrop(noEdits, size, handle, dx, dy)
      expect(editedSize(free, size)).toEqual({
        width: dx ? 16 : 1200,
        height: dy ? 16 : 800,
      })
      const start = chooseAspect(noEdits, size, '4:3')
      const result = editedSize(resizeCrop(start, size, handle, dx, dy), size)
      expect(result.height).toBe(16)
      expect(result.width).toBe(21)
    })
  }
})

test('a frame slides along the border of a tilted photo', () => {
  const edits = { ...noEdits, angle: 20, crop: { ...crop, x: 0.4, y: 0.4 } }
  for (const dx of [-0.1, 0, 0.1]) {
    // The drag points far below the photo. The frame still follows sideways.
    const moved = moveCrop(edits, size, dx, 1).crop!
    expect(moved.x).toBeCloseTo(0.4 + dx)
    expect(moved.y).toBeGreaterThan(0.4)
  }
})

test('a square crop stays square when the photo gets another shape', () => {
  const wide = { width: 5472, height: 3080 }
  const developed = { width: 5496, height: 3672 }
  let edits = chooseAspect(noEdits, wide, '1:1')
  edits = resizeCrop(edits, wide, 'se', -0.2, -0.2)
  for (const recipe of [edits, turn(edits, 1), { ...edits, angle: 12 }])
    for (const shape of [wide, developed]) {
      const { width, height } = editedSize(recipe, shape)
      expect(Math.abs(width - height)).toBeLessThanOrEqual(1)
    }
})
