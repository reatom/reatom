// Fixed half-stop lift for the film preset. Camera compensation is already
// present in the sensor values, so never reapply the EXIF bias.
export const filmRawSettings = { noAutoBright: true, bright: Math.SQRT2 }

// LibRaw's default transfer curve is close to Rec. 709. Convert to the
// sRGB curve expected by the canvas and the film grade before encoding.
const srgb = Uint8ClampedArray.from({ length: 256 }, (_, i) => {
  const v = i / 255
  const linear = v < 0.081 ? v / 4.5 : ((v + 0.099) / 1.099) ** (1 / 0.45)
  return (
    255 *
    (linear <= 0.0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055)
  )
})

export function prepareFilmRgb(rgb: Uint8Array) {
  for (let i = 0; i < rgb.length; i++) rgb[i] = srgb[rgb[i]]
}
