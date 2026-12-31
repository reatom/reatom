import {
  amberLightMask,
  applyAmberFilm,
  applyFilm,
  applyFilmVignette,
  applyPortra160,
  mixFilmIntensity,
} from './film'

self.onmessage = async ({
  data: { blob: source, preset, intensity },
}: MessageEvent<{
  blob: Blob
  preset: 'amber' | 'classic' | 'portra'
  intensity: number
}>) => {
  try {
    const bitmap = await createImageBitmap(source)
    const { width, height } = bitmap
    const canvas = new OffscreenCanvas(width, height)
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) throw new Error('Canvas unavailable')
    context.drawImage(bitmap, 0, 0)
    bitmap.close()
    const lighting = preset === 'amber' ? amberLighting(canvas) : null
    for (let y = 0; y < height; y += 256) {
      const strip = context.getImageData(0, y, width, Math.min(256, height - y))
      const original = intensity === 100 ? null : strip.data.slice()
      if (lighting)
        applyAmberFilm(
          strip.data,
          width,
          y,
          height,
          lighting.curve,
          lighting.glow(y, strip.height),
          lighting.tint,
        )
      else if (preset === 'portra') applyPortra160(strip.data, width, y, height)
      else applyFilm(strip.data, width, y, height)
      if (original) mixFilmIntensity(original, strip.data, intensity)
      applyFilmVignette(strip.data, width, y, height, intensity)
      context.putImageData(strip, 0, y)
    }
    const type = source.type === 'image/jpeg' ? 'image/jpeg' : 'image/png'
    const blob = await canvas.convertToBlob({ type, quality: 0.96 })
    self.postMessage({ blob })
  } catch {
    self.postMessage({ error: 'Unable to render this image at full size.' })
  }
}

// Diffuse just the highlight mask at a reduced resolution. Only the current
// strip needs a full-size buffer, even for large RAW files.
function amberLighting(source: OffscreenCanvas) {
  const { width, height } = source
  const factor = Math.min(1, 640 / Math.max(width, height))
  const w = Math.max(1, Math.round(width * factor))
  const h = Math.max(1, Math.round(height * factor))
  const mask = new OffscreenCanvas(w, h)
  const ctx = mask.getContext('2d')!
  ctx.drawImage(source, 0, 0, w, h)
  const sample = ctx.getImageData(0, 0, w, h)
  const { curve, tint, clipped } = amberLightMask(sample.data)
  ctx.putImageData(sample, 0, 0)
  const blurred = new OffscreenCanvas(w, h)
  const blur = blurred.getContext('2d')!
  blur.filter = 'blur(3px)'
  blur.drawImage(mask, 0, 0)
  // Spread only the original near-white sources beyond the tighter bloom.
  ctx.putImageData(new ImageData(clipped, w, h), 0, 0)
  blur.filter = 'blur(8px)'
  blur.globalAlpha = 0.5
  blur.drawImage(mask, 0, 0)
  const strip = new OffscreenCanvas(width, 256).getContext('2d', {
    willReadFrequently: true,
  })!
  return {
    curve,
    tint,
    glow(top: number, rows: number) {
      strip.clearRect(0, 0, width, rows)
      strip.drawImage(blurred, 0, -top, width, height)
      return strip.getImageData(0, 0, width, rows).data
    },
  }
}
