// Calibrated against the paired original and Darktable reference for the
// RGB primaries preset (hue/purity: R +7/20, G +5/-9, B -7/-17, tint +70/4).
// Work in linear light so contrast doesn't independently clip dark channels.
const linear = Float64Array.from({ length: 256 }, (_, i) => {
  const v = i / 255
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
})

function srgb(v: number) {
  return 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)
}

// Seed from pixel coordinates so grain is stable across renders and strips.
function noise(x: number, y: number) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return (n ^ (n >>> 16)) / 2147483648
}

// Interpolate neighboring samples to avoid square blocks at full resolution.
function coarseGrain(x: number, y: number) {
  const left = Math.floor(x)
  const top = Math.floor(y)
  const dx = x - left
  const dy = y - top
  const upper = noise(left, top) * (1 - dx) + noise(left + 1, top) * dx
  const lower = noise(left, top + 1) * (1 - dx) + noise(left + 1, top + 1) * dx
  return upper * (1 - dy) + lower * dy
}

export function applyFilm(
  data: Uint8ClampedArray,
  width: number,
  top: number,
  height = width,
) {
  // Scale grain with the whole photo so it survives fit-to-screen downsampling.
  const spacing = Math.max(1.6, Math.max(width, height) / 2000)
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue
    const r = linear[data[i]]
    const g = linear[data[i + 1]]
    const b = linear[data[i + 2]]
    const red = 0.9253 * r + 0.1075 * g + 0.0072 * b
    const green = 0.0346 * r + 0.8113 * g + 0.1655 * b
    const blue = -0.0372 * r + 0.0584 * g + 0.8945 * b
    const y = 0.2126 * red + 0.7152 * green + 0.0722 * blue

    // +30% contrast around middle gray. Fade the +10% shadow chroma
    // adjustment into the global -7% grade two stops below middle gray.
    const gain = (y / 0.186) ** 0.3
    const chroma = 0.93 + 0.1 / (1 + (y / 0.045) ** 2)

    // ISO 1600 approximation with full midtone weighting at 30% strength.
    const x = (i / 4) % width
    const row = top + Math.floor(i / 4 / width)
    const texture =
      0.8 * coarseGrain(x / spacing, row / spacing) + 0.4 * noise(x + 137, row)
    const tone = Math.min(1, Math.sqrt(y * gain))
    const grain = texture * 50 * 0.3 * 4 * tone * (1 - tone)
    data[i] = srgb((y + (red - y) * chroma) * gain) + grain
    data[i + 1] = srgb((y + (green - y) * chroma) * gain) + grain
    data[i + 2] = srgb((y + (blue - y) * chroma) * gain) + grain
  }
}

function smoothStep(x: number) {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}

// Measure how much of the frame would receive the highlight lift. A
// narrow reflection and a broad pale wall can share the same peak value.
function highlightWeight(value: number) {
  return smoothStep((value - 55) / 105)
}

export function amberToneCurve(peak = 255, broadLight = 0, night = 0) {
  const lift = 68 * smoothStep((225 - peak) / 100)
  return Float64Array.from({ length: 256 }, (_, v) => {
    const dramatic = 0.63 * v + 0.0029 * v * v + lift * highlightWeight(v)
    // Keep texture in diffuse light by spreading the contrast more evenly.
    const diffuse = 0.67 * v + 0.00185 * v * v
    const normal = 3 + dramatic * (1 - broadLight) + diffuse * broadLight
    // Keep silhouettes dark and leave room for bright windows to stand out.
    const lowKey = 2 + 0.29 * v + 0.0028 * v * v
    const level = normal + night * (lowKey - normal)
    const tone =
      level <= 176 ? level : 176 + 73 * (1 - Math.exp((176 - level) / 73))
    // Lift the upper midtones by up to six levels, tapering before white.
    return (
      tone + 6 * smoothStep((tone - 130) / 60) * smoothStep((225 - tone) / 35)
    )
  })
}

const defaultCurve = amberToneCurve()

// Measure the top 0.5% once per image, ignoring invisible pixels. Reuse
// the small sample as a light mask so bloom crosses worker strip boundaries.
export function amberLightMask(sample: Uint8ClampedArray) {
  const histogram = new Uint32Array(256)
  let count = 0
  let warmArea = 0
  let litArea = 0
  const clipped = new Uint8ClampedArray(sample.length)
  for (let i = 0; i < sample.length; i += 4) {
    if (!sample[i + 3]) continue
    const luma = Math.round(
      0.2126 * sample[i] + 0.7152 * sample[i + 1] + 0.0722 * sample[i + 2],
    )
    // Estimate a yellow cast from the lit parts of the frame. Black
    // borders and tiny colored lights shouldn't set the white balance.
    const weight = smoothStep(luma / 80) * sample[i + 3]
    const yellow = Math.min(sample[i], sample[i + 1]) - sample[i + 2]
    litArea += weight
    warmArea += weight * smoothStep((yellow - 4) / 32)
    clipped[i + 3] = sample[i + 3] * smoothStep((luma - 232) / 20)
    sample[i] = luma
    histogram[luma]++
    count++
  }
  function upperQuantile(fraction: number) {
    let v = 255
    let remaining = count * fraction
    while (v > 0 && (remaining -= histogram[v]) > 0) v--
    return v
  }
  const peak = upperQuantile(0.005)
  // Night lighting needs both near-white sources and a mostly dark frame.
  // A dim interior without bright lights still gets the normal highlight lift.
  const night =
    smoothStep((peak - 195) / 50) * smoothStep((110 - upperQuantile(0.2)) / 45)
  let coverage = 0
  for (let v = 0; v < histogram.length; v++) {
    coverage += histogram[v] * highlightWeight(v)
  }
  // Fade between curves as the effective highlighted area grows from 6% to 32%.
  const broadLight = smoothStep((coverage / Math.max(1, count) - 0.06) / 0.26)
  const curve = amberToneCurve(peak, broadLight, night)
  const threshold = 150 + 45 * broadLight + 25 * night
  for (let i = 0; i < sample.length; i += 4) {
    // In diffuse light, reserve bloom for the brightest reflections.
    const strength = smoothStep(
      (curve[sample[i]] - threshold) / (235 - threshold),
    )
    sample[i] = sample[i + 1] = sample[i + 2] = 255
    sample[i + 3] *= strength * (1 - 0.6 * night)
  }
  const tint = 1 - smoothStep((warmArea / Math.max(1, litArea) - 0.1) / 0.45)
  return { curve, tint, clipped }
}

export function applyAmberFilm(
  data: Uint8ClampedArray,
  width: number,
  top: number,
  height = width,
  curve = defaultCurve,
  glow?: Uint8ClampedArray,
  tint = 1,
) {
  const spacing = Math.max(1.2, Math.max(width, height) / 2600)
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2]
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b
    const t = luma / 255
    const low = Math.min(254, Math.floor(luma))
    const tone = curve[low] + (luma - low) * (curve[low + 1] - curve[low])

    // Feather the hue adjustments near neutrals. Keep red and orange accents,
    // quiet foliage and blues, and steer greens slightly toward olive.
    const red = Math.min(1, Math.max(0, r - Math.max(g, b)) / 96)
    const green = Math.min(1, Math.max(0, g - Math.max(r, b)) / 80)
    const blue = Math.min(1, Math.max(0, b - r) / 96)
    const yellow = Math.min(1, Math.max(0, Math.min(r, g) - b) / 100)
    const saturation = Math.min(
      1,
      0.82 + 0.1 * yellow + 0.19 * red - 0.18 * green - 0.1 * blue,
    )
    // Saturated red bulbs have low luminance even at full intensity. Keep
    // enough headroom above black for their red channel to survive grading.
    const base = Math.max(
      tone + t * (8 * red + 7 * yellow - 12 * green - 16 * blue),
      red * 0.18 * r,
    )

    // Bias toward copper in the shadows and gold in the lights. Protect
    // individual yellow surfaces even in an otherwise cool scene.
    const warmth =
      smoothStep(tone / 55) *
      (1 - 0.45 * t) *
      tint *
      (1 - smoothStep(yellow / 0.15))
    const x = (i / 4) % width
    const row = top + Math.floor(i / 4 / width)
    const texture =
      0.65 * coarseGrain(x / spacing, row / spacing) +
      0.55 * noise(x + 137, row)
    const grain = 9 * texture * Math.min(1, tone / 45) * (1 - 0.55 * t * t)
    // Under warm light the darkest oranges can drift toward olive even
    // when the scene tint is off. Shift their hue toward copper, fading
    // out at neutral, pure red, yellow and the brighter midtones.
    const orange = r > g && g > b ? (r - g) / (r - b) : 0
    const shadow = 1 - smoothStep((tone - 12) / 50)
    const copper =
      (g - b) * saturation * shadow * 0.3 * smoothStep((orange - 0.4) / 0.25)
    // Warm RAW development also pushes dark ochre toward yellow. Restore
    // red in that narrow band only when the scene itself is warm.
    const ochre =
      (g - b) *
      saturation *
      (1 - tint) *
      smoothStep((orange - 0.08) / 0.25) *
      (1 - smoothStep((orange - 0.4) / 0.18)) *
      (1 - smoothStep((tone - 28) / 32))
    const dr =
      (r - luma) * saturation +
      (10 - 3 * t) * warmth +
      4 * green +
      4 * yellow +
      0.3 * copper +
      0.29 * ochre
    const dg = (g - luma) * saturation + t * 2 * warmth - copper - 0.105 * ochre
    const db = (b - luma) * saturation - 4 * warmth
    // A restrained halo lifts nearby surfaces and fades at both extremes.
    const halo = glow
      ? ((14 * glow[i + 3]) / 255) * Math.min(1, tone / 24) * (1 - tone / 255)
      : 0
    const level = base + grain + halo
    // Scale all three channels together to preserve hue near the gamut limits.
    const depth = -Math.min(dr, dg, db)
    const scale = Math.min(
      1,
      (level - 1) / Math.max(1, depth),
      (255 - level) / Math.max(1, dr, dg, db),
    )

    // When lifting golden light, adding the same amount to every channel
    // washes it out. Blend toward a proportional lift, rolling off the
    // brightest channel first so the others don't keep rising toward white.
    const preserveGold =
      (1 - tint) *
      smoothStep((yellow - 0.12) / 0.42) *
      smoothStep((tone - luma - 5) / Math.max(12, 0.2 * luma))
    let goldGain = 0
    if (preserveGold > 0) {
      const peak = Math.max(r, g)
      const target = (peak * base) / luma
      const shoulder = Math.max(232, peak)
      const room = 255 - shoulder
      const rolled =
        target <= shoulder
          ? target
          : room === 0
            ? 255
            : shoulder + room * (1 - Math.exp((shoulder - target) / room))
      goldGain = (preserveGold * rolled) / peak
    }
    const offset = level - preserveGold * base
    const chroma = scale * (1 - preserveGold)
    data[i] = offset + dr * chroma + r * goldGain
    data[i + 1] = offset + dg * chroma + g * goldGain
    data[i + 2] = offset + db * chroma + b * goldGain
  }
}

// Portra 160 interpretation for sRGB input. Keep the midtones open, with
// a soft shoulder and finer, less pronounced grain than the street presets.
export function applyPortra160(
  data: Uint8ClampedArray,
  width: number,
  top: number,
  height: number,
) {
  const spacing = Math.max(1.1, Math.max(width, height) / 3050)
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b
    const t = luma / 255
    const mid = 4 * t * (1 - t)
    const tone = 5 + 0.97 * luma + 6 * mid - 6 * smoothStep((luma - 175) / 80)
    const x = (i / 4) % width
    const y = top + Math.floor(i / 4 / width)
    const texture =
      0.7 * coarseGrain(x / spacing, y / spacing) + 0.4 * noise(x + 137, y)
    const grain = 6 * mid * texture
    // Keep peach and tan hues closer to their original saturation. Ease
    // foliage and blues back, with a slight cyan bias in the shadows.
    const warm = smoothStep((r - b) / 55) * smoothStep((g - b) / 24)
    const saturation = 0.88 + 0.08 * warm
    const shadow = 1 - smoothStep(luma / 100)
    const level = tone + grain
    data[i] = level + (r - luma) * saturation + 3 * mid - 2 * shadow
    data[i + 1] = level + (g - luma) * saturation + mid
    data[i + 2] = level + (b - luma) * saturation - 3 * mid + shadow
  }
}

// Scale the complete preset, including grain and bloom, from the source pixels.
export function mixFilmIntensity(
  original: Uint8ClampedArray,
  graded: Uint8ClampedArray,
  intensity: number,
) {
  const scale = intensity / 100
  for (let i = 0; i < graded.length; i++) {
    graded[i] = original[i] + (graded[i] - original[i]) * scale
  }
}

// Use full-frame coordinates so the falloff stays continuous across strips.
export function applyFilmVignette(
  data: Uint8ClampedArray,
  width: number,
  top: number,
  height: number,
  intensity: number,
) {
  const scale = intensity / 100
  // Keep the base subtle, then deepen the corners from 10% to 40% at 2×.
  const strength = 0.1 * scale * scale
  const dx = 2 / Math.max(1, width - 1)
  const dy = 2 / Math.max(1, height - 1)
  for (let row = top, i = 0; i < data.length; row++) {
    const y = (row - (height - 1) / 2) * dy
    for (let col = 0; col < width; col++, i += 4) {
      if (!data[i + 3]) continue
      const x = (col - (width - 1) / 2) * dx
      const gain = 1 - strength * smoothStep((x * x + y * y - 0.2) / 1.8)
      data[i] *= gain
      data[i + 1] *= gain
      data[i + 2] *= gain
    }
  }
}
