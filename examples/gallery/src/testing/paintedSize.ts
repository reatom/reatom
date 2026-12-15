// A canvas can retain its dimensions after its pixels have been cleared.
// Sample the opaque JPEG through a scratch canvas (including bitmaprenderer).
export function paintedSize(image: HTMLElement): [number, number] {
  if (
    image instanceof HTMLImageElement &&
    image.complete &&
    image.naturalWidth
  ) {
    return [image.naturalWidth, image.naturalHeight]
  }
  if (image instanceof HTMLCanvasElement && image.width && image.height) {
    const sample = document.createElement('canvas').getContext('2d')!
    sample.drawImage(image, 0, 0, 1, 1)
    if (sample.getImageData(0, 0, 1, 1).data[3] === 255) {
      return [image.width, image.height]
    }
  }
  throw new Error('No decoded pixels in the preview')
}
