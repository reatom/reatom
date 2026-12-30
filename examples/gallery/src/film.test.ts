import { expect, test } from 'vitest'
import {
  amberLightMask,
  amberToneCurve,
  applyAmberFilm,
  applyFilm,
  applyFilmVignette,
  applyPortra160,
  mixFilmIntensity,
} from './film'

test('film preserves alpha and renders identical grain across strip boundaries', () => {
  const pixels = new Uint8ClampedArray(
    Array(32).fill([128, 128, 128, 170]).flat(),
  )
  const strips = pixels.slice()
  applyFilm(pixels, 8, 0)
  applyFilm(strips.subarray(0, 64), 8, 0)
  applyFilm(strips.subarray(64), 8, 2)
  expect(strips).toEqual(pixels)
  expect(new Set(pixels.filter((_, i) => i % 4 === 0)).size).toBeGreaterThan(1)
  expect(pixels.every((v, i) => i % 4 !== 3 || v === 170)).toBe(true)
})

test('grain remains visible when a portrait is reduced to quarter size', () => {
  const width = 128
  const pixels = new Uint8ClampedArray(width * width * 4).fill(128)
  applyFilm(pixels, width, 0, 6000)
  const samples = []
  for (let y = 0; y < width; y += 4) {
    for (let x = 0; x < width; x += 4) {
      let sum = 0
      for (let dy = 0; dy < 4; dy++)
        for (let dx = 0; dx < 4; dx++)
          sum += pixels[((y + dy) * width + x + dx) * 4]
      samples.push(sum / 16)
    }
  }
  const mean = samples.reduce((a, b) => a + b) / samples.length
  const variance =
    samples.reduce((sum, v) => sum + (v - mean) ** 2, 0) / samples.length
  expect(Math.sqrt(variance)).toBeGreaterThan(3)
})

// Average over grain and compare to small patches in the Darktable reference.
test.each([
  [
    [50, 27, 8],
    [31, 15, 3],
  ],
  [
    [106, 77, 46],
    [93, 67, 39],
  ],
  [
    [239, 66, 38],
    [233, 85, 14],
  ],
  [
    [250, 185, 88],
    [255, 205, 112],
  ],
])('film grade matches reference for %j', (input, expected) => {
  const pixels = new Uint8ClampedArray(
    Array(256)
      .fill([...input, 255])
      .flat(),
  )
  applyFilm(pixels, 16, 0)
  expected.forEach((value, channel) => {
    let sum = 0
    for (let i = channel; i < pixels.length; i += 4) sum += pixels[i]
    expect(Math.abs(sum / 256 - value)).toBeLessThan(5)
  })
})

function amberPatch(r: number, g = r, b = r) {
  const pixels = new Uint8ClampedArray(Array(1024).fill([r, g, b, 255]).flat())
  applyAmberFilm(pixels, 32, 0)
  return [0, 1, 2].map((channel) => {
    let sum = 0
    for (let i = channel; i < pixels.length; i += 4) sum += pixels[i]
    return sum / 1024
  })
}

test('Amber keeps deep blacks, copper shadows and soft highlights', () => {
  const black = amberPatch(0)
  const [r, g, b] = amberPatch(64)
  const white = amberPatch(255)
  expect(Math.min(...black)).toBeGreaterThan(0)
  expect(Math.max(...black)).toBeLessThan(5)
  expect(r).toBeLessThan(64)
  expect(r - g).toBeGreaterThan(7)
  expect(g - b).toBeGreaterThan(3)
  expect(r - g).toBeGreaterThan(g - b)
  expect(Math.max(...white)).toBeLessThan(250)
  expect(Math.min(...white)).toBeGreaterThan(235)
})

test('Amber preserves red accents and mutes foliage', () => {
  const red = amberPatch(200, 50, 40)
  const green = amberPatch(50, 200, 40)
  expect(red[0] - red[1]).toBeGreaterThan(140)
  expect(green[1] - green[0]).toBeLessThan(110)
})

test('Amber grain is fine, stable across worker strips and preserves alpha', () => {
  const pixels = new Uint8ClampedArray(
    Array(1024).fill([128, 128, 128, 180]).flat(),
  )
  const strips = pixels.slice()
  applyAmberFilm(pixels, 32, 0)
  applyAmberFilm(strips.subarray(0, 1280), 32, 0)
  applyAmberFilm(strips.subarray(1280), 32, 10)
  expect(strips).toEqual(pixels)
  expect(pixels.every((v, i) => i % 4 !== 3 || v === 180)).toBe(true)
  const values = pixels.filter((_, i) => i % 4 === 0)
  const range = Math.max(...values) - Math.min(...values)
  expect(range).toBeGreaterThan(9)
  expect(range).toBeLessThan(23)
})

test('Amber opens dim highlights without lifting blacks or losing bright detail', () => {
  const bright = amberToneCurve(255)
  const dim = amberToneCurve(125)
  expect(dim[0]).toBe(3)
  expect(dim[40]).toBe(bright[40])
  expect(dim[120] - bright[120]).toBeGreaterThan(40)
  expect(dim[255]).toBeLessThan(250)
  for (const curve of [bright, dim]) {
    expect(curve.every((v, i) => !i || v > curve[i - 1])).toBe(true)
    expect(curve[255] - curve[235]).toBeLessThan(curve[175] - curve[155])
  }
})

test('Amber masks only bright sources and ignores transparent pixels', () => {
  const sample = new Uint8ClampedArray(32 * 4).fill(32)
  sample.set([32, 32, 32, 255, 140, 140, 140, 255, 255, 255, 255, 0])
  const { curve } = amberLightMask(sample)
  expect(curve[140]).toBeCloseTo(amberToneCurve(140)[140])
  expect(sample[3]).toBe(0)
  expect(sample[7]).toBeGreaterThan(0)
  expect(sample[11]).toBe(0)
})

test('Amber glow crosses strips without changing grain or transparent pixels', () => {
  const pixels = new Uint8ClampedArray(Array(8).fill([55, 55, 55, 180]).flat())
  pixels[3] = 0
  const plain = pixels.slice(),
    strips = pixels.slice()
  const glow = new Uint8ClampedArray(32)
  glow[15] = glow[19] = 128
  const curve = amberToneCurve(125)
  applyAmberFilm(plain, 2, 0, 4, curve)
  applyAmberFilm(pixels, 2, 0, 4, curve, glow)
  for (const i of [0, 16])
    applyAmberFilm(
      strips.subarray(i, i + 16),
      2,
      i / 8,
      4,
      curve,
      glow.subarray(i, i + 16),
    )
  expect(strips).toEqual(pixels)
  expect(pixels[12]).toBeGreaterThan(plain[12])
  expect(pixels[16]).toBeGreaterThan(plain[16])
  expect(pixels[20]).toBe(plain[20])
  expect(pixels[0]).toBe(55)
})

test('Amber distinguishes isolated lights from broad highlights with the same peak', () => {
  function scene(brightPixels: number) {
    const sample = new Uint8ClampedArray(100 * 4)
    for (let i = 0; i < 100; i++) {
      const v = i < brightPixels ? 160 : 38
      sample.set([v, v, v, 255], i * 4)
    }
    const { curve } = amberLightMask(sample)
    return { curve, glow: sample[3] }
  }
  const sparse = scene(4)
  const mixed = scene(18)
  const broad = scene(36)
  expect(sparse.curve[160]).toBeCloseTo(amberToneCurve(160)[160])
  expect(sparse.glow).toBeGreaterThan(100)
  expect(broad.glow).toBe(0)
  expect(broad.curve[160]).toBeLessThan(165)
  expect(broad.curve[160]).toBeGreaterThan(145)
  expect(mixed.curve[160]).toBeGreaterThan(broad.curve[160])
  expect(mixed.curve[160]).toBeLessThan(sparse.curve[160])
  for (const { curve } of [sparse, mixed, broad]) {
    expect(curve[0]).toBe(3)
    expect(curve.every((v, i) => !i || v > curve[i - 1])).toBe(true)
  }
})

test('Amber keeps night silhouettes dark while retaining windows and saturated red lights', () => {
  const sample = new Uint8ClampedArray(
    Array(100).fill([26, 26, 26, 255]).flat(),
  )
  sample.fill(255, 95 * 4)
  const { curve } = amberLightMask(sample)
  expect(curve[26]).toBeLessThan(13)
  expect(curve[58]).toBeLessThan(32)
  expect(curve[177]).toBeLessThan(150)
  expect(curve[255]).toBeGreaterThan(220)
  expect(curve.every((v, i) => !i || v > curve[i - 1])).toBe(true)
  expect(sample[99 * 4 + 3]).toBeLessThan(110)
  const bulb = new Uint8ClampedArray([255, 5, 4, 255])
  applyAmberFilm(bulb, 1, 0, 1, curve)
  expect(bulb[0]).toBeGreaterThan(170)
  expect(bulb[1]).toBeLessThan(10)
})

test('Amber leaves dim interiors and bright diffuse scenes on their existing curves', () => {
  function sample(background: number, peak: number) {
    const pixels = new Uint8ClampedArray(
      Array(100).fill([background, background, background, 255]).flat(),
    )
    pixels.set([peak, peak, peak, 255])
    return amberLightMask(pixels).curve
  }
  expect(sample(37, 127)).toEqual(amberToneCurve(127))
  expect(sample(135, 255)).toEqual(amberToneCurve(255, 1))
})

test('Amber suppresses added tint under yellow lighting and protects yellow subjects', () => {
  const warm = [190, 165, 90, 255]
  const neutral = [120, 120, 120, 255]
  const scene = new Uint8ClampedArray([...warm, ...warm, ...warm, ...neutral])
  const { tint, curve } = amberLightMask(scene)
  expect(tint).toBe(0)
  const pixels = new Uint8ClampedArray([...warm, ...neutral])
  applyAmberFilm(pixels, 2, 0, 1, curve, undefined, tint)
  expect(pixels[1] - pixels[2]).toBeLessThanOrEqual(warm[1] - warm[2])
  expect(pixels[4]).toBe(pixels[6])
  const isolated = new Uint8ClampedArray(warm)
  applyAmberFilm(isolated, 1, 0, 1, curve)
  expect(isolated).toEqual(pixels.slice(0, 4))
})

test('Amber lifts highlights but leaves the white endpoint alone', () => {
  const curve = amberToneCurve()
  const original = (v: number) => {
    const level = 3 + 0.63 * v + 0.0029 * v * v
    return level <= 176 ? level : 176 + 73 * (1 - Math.exp((176 - level) / 73))
  }
  expect(curve[100]).toBeCloseTo(original(100))
  expect(Math.max(...curve.map((value, i) => value - original(i)))).toBeCloseTo(
    6,
    1,
  )
  expect(curve[255]).toBeCloseTo(original(255))
})

test('wide halo only comes from visible, near-white light sources', () => {
  const sample = new Uint8ClampedArray([
    220, 220, 220, 255, 255, 180, 0, 255, 245, 245, 245, 255, 255, 255, 255,
    255, 255, 255, 255, 0,
  ])
  const { clipped } = amberLightMask(sample)
  expect(clipped[3]).toBe(0)
  expect(clipped[7]).toBe(0)
  expect(clipped[11]).toBeGreaterThan(0)
  expect(clipped[11]).toBeLessThan(255)
  expect(clipped[15]).toBe(255)
  expect(clipped[19]).toBe(0)
})

test('Amber keeps dark brick copper under warm lamps without tinting neutral shadows', () => {
  const pixels = new Uint8ClampedArray(
    Array(256).fill([50, 20, 2, 255, 40, 40, 40, 255]).flat(),
  )
  applyAmberFilm(pixels, 32, 0, 16, amberToneCurve(255, 0, 1), undefined, 0)
  let red = 0,
    green = 0,
    blue = 0
  for (let i = 0; i < pixels.length; i += 8) {
    red += pixels[i]
    green += pixels[i + 1]
    blue += pixels[i + 2]
    expect(pixels[i + 4]).toBe(pixels[i + 5])
    expect(pixels[i + 5]).toBe(pixels[i + 6])
  }
  // Hue of the brick in the reference is about 15 degrees.
  expect((60 * (green - blue)) / (red - blue)).toBeCloseTo(15, 0)
})

test('Amber preserves the copper hue of shadowed ochre under warm lamps', () => {
  // Representative developed RGB samples from the hanging sign in DSC06104.
  const scene = new Uint8ClampedArray(Array(100).fill([85, 50, 1, 255]).flat())
  scene.fill(255, 95 * 4)
  const { tint, curve } = amberLightMask(scene)
  for (const [r, g, b] of [
    [49, 32, 2],
    [71, 43, 1],
    [85, 50, 1],
  ]) {
    const patch = new Uint8ClampedArray(Array(256).fill([r, g, b, 255]).flat())
    applyAmberFilm(patch, 16, 0, 16, curve, undefined, tint)
    let red = 0,
      green = 0
    for (let i = 0; i < patch.length; i += 4) {
      red += patch[i] - patch[i + 2]
      green += patch[i + 1] - patch[i + 2]
    }
    const hue = (60 * green) / red
    expect(hue).toBeGreaterThan(24)
    expect(hue).toBeLessThan(30)
  }
})

test('Amber retains golden light when lifting a dim interior', () => {
  // Developed tabletop and forehead samples from DSC06116.
  const curve = amberToneCurve(160)
  for (const [r, g, b] of [
    [189, 136, 52],
    [169, 97, 29],
  ]) {
    const patch = new Uint8ClampedArray(Array(256).fill([r, g, b, 255]).flat())
    applyAmberFilm(patch, 16, 0, 16, curve, undefined, 0)
    let red = 0,
      green = 0,
      blue = 0
    for (let i = 0; i < patch.length; i += 4) {
      red += patch[i]
      green += patch[i + 1]
      blue += patch[i + 2]
    }
    expect(red / 256).toBeGreaterThan(r + 30)
    expect(green / red).toBeCloseTo(g / r, 1)
    expect(blue / red).toBeCloseTo(b / r, 1)
  }
})

test('film intensity scales the preset change and clamps channel limits', () => {
  const original = new Uint8ClampedArray([80, 120, 200, 190])
  const mix = (intensity: number) => {
    const graded = new Uint8ClampedArray([100, 100, 240, 190])
    mixFilmIntensity(original, graded, intensity)
    return [...graded]
  }
  expect(mix(0)).toEqual([...original])
  expect(mix(50)).toEqual([90, 110, 220, 190])
  expect(mix(100)).toEqual([100, 100, 240, 190])
  expect(mix(200)).toEqual([120, 80, 255, 190])
})

test('film vignette deepens toward the corners without seams or a center shift', () => {
  const render = (intensity: number) => {
    const pixels = new Uint8ClampedArray(7 * 5 * 4).fill(200)
    applyFilmVignette(pixels, 7, 0, 5, intensity)
    return pixels
  }
  expect(render(0).every((v) => v === 200)).toBe(true)
  expect(render(100)[0]).toBe(180)
  const doubled = render(200)
  expect(doubled[0]).toBe(120)
  expect(doubled[3]).toBe(200)
  expect(doubled[3 * 4]).toBeGreaterThan(120)
  expect(doubled[3 * 4]).toBeLessThan(200)
  expect(doubled[17 * 4]).toBe(200)
  const strips = render(0)
  const boundary = 2 * 7 * 4
  applyFilmVignette(strips.subarray(0, boundary), 7, 0, 5, 200)
  applyFilmVignette(strips.subarray(boundary), 7, 2, 5, 200)
  expect(strips).toEqual(doubled)
})

test('Portra keeps warm tones natural, softens highlights and uses continuous fine grain', () => {
  const pixels = new Uint8ClampedArray([
    205, 154, 122, 160, 255, 255, 255, 255, 128, 128, 128, 255, 17, 26, 42, 0,
  ])
  const strips = pixels.slice()
  applyPortra160(pixels, 2, 0, 2)
  applyPortra160(strips.subarray(0, 8), 2, 0, 2)
  applyPortra160(strips.subarray(8), 2, 1, 2)
  expect(strips).toEqual(pixels)
  expect(pixels[0] - pixels[2]).toBeCloseTo(85, -1)
  expect(pixels[3]).toBe(160)
  expect(pixels[4]).toBeGreaterThan(240)
  expect(pixels[4]).toBeLessThan(255)
  expect(pixels[8]).toBeGreaterThan(pixels[10])
  expect([...pixels.slice(12)]).toEqual([17, 26, 42, 0])
})

test('Portra grain sits midway between its original fine grain and Street Amber', () => {
  const grain = (apply: typeof applyPortra160) => {
    const patch = new Uint8ClampedArray(128 * 128 * 4).fill(128)
    apply(patch, 128, 0, 6000)
    const red = Array.from(patch.filter((_, i) => i % 4 === 0))
    const mean = red.reduce((sum, value) => sum + value, 0) / red.length
    return Math.sqrt(
      red.reduce((sum, value) => sum + (value - mean) ** 2, 0) / red.length,
    )
  }
  // The original Portra mid-gray patch had a standard deviation of 1.2 levels.
  const midpoint = (1.2 + grain(applyAmberFilm)) / 2
  expect(Math.abs(grain(applyPortra160) - midpoint)).toBeLessThan(0.15)
})
