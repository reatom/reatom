// Runs before the gallery build and changes nothing in it. It gives the preview:
// 1. a folder of generated photos behind the "Open folder" button. The folder is
//    in the private file system of this site, so the handle is a real one;
// 2. a count of the atoms and actions that each image creates.
{
  const own = window.name === 'own-folder'
  const native = window.showDirectoryPicker?.bind(window)

  const scenes = {
    Coast: { hue: 200, count: 16 },
    Mountains: { hue: 260, count: 16 },
    Dunes: { hue: 28, count: 16 },
  }

  function random(seed) {
    return () => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
  }

  /** A landscape: sky, sun and layered hills. */
  async function photo(hue, seed) {
    const next = random(seed)
    const portrait = next() > 0.75
    const [width, height] = portrait ? [900, 1200] : [1200, 800]
    const canvas = new OffscreenCanvas(width, height)
    const c = canvas.getContext('2d')
    const tint = hue + next() * 50 - 25
    const dusk = next()
    const sky = c.createLinearGradient(0, 0, 0, height * 0.7)
    sky.addColorStop(0, `hsl(${tint} 55% ${25 + dusk * 35}%)`)
    sky.addColorStop(1, `hsl(${tint + 130 * (1 - dusk)} 70% ${68 + dusk * 15}%)`)
    c.fillStyle = sky
    c.fillRect(0, 0, width, height)
    c.fillStyle = `hsl(${45 - dusk * 20} 95% 88%)`
    c.beginPath()
    c.arc(width * (0.2 + next() * 0.6), height * (0.18 + next() * 0.3), 30 + next() * 45, 0, 7)
    c.fill()
    for (let layer = 0; layer < 5; layer++) {
      const [a, b, p, q] = [next() * 6, next() * 6, 1 + next() * 2, 3 + next() * 4]
      const top = height * (0.45 + layer * 0.11)
      c.fillStyle = `hsl(${tint + layer * 6} ${30 + layer * 6}% ${52 - layer * 10}%)`
      c.beginPath()
      c.moveTo(0, height)
      for (let x = 0; x <= width; x += 6) {
        const t = x / width
        c.lineTo(x, top - (Math.sin(a + t * p * 3) * 0.08 + Math.sin(b + t * q * 4) * 0.025) * height)
      }
      c.lineTo(width, height)
      c.fill()
    }
    return canvas.convertToBlob({ type: 'image/jpeg', quality: 0.88 })
  }

  async function sampleFolder() {
    const root = await navigator.storage.getDirectory()
    const folder = await root.getDirectoryHandle('Sample photos', { create: true })
    let seed = 1
    for (const [name, { hue, count }] of Object.entries(scenes)) {
      const album = await folder.getDirectoryHandle(name, { create: true })
      for (let i = 1; i <= count; i++) {
        const blobSeed = seed++ * 7919
        const file = await album.getFileHandle(
          `${name} ${String(i).padStart(2, '0')}.jpg`,
          { create: true },
        )
        if ((await file.getFile()).size > 0) continue
        const stream = await file.createWritable()
        await stream.write(await photo(hue, blobSeed))
        await stream.close()
      }
    }
    return folder
  }

  window.showDirectoryPicker = (options) =>
    own && native ? native(options) : sampleFolder()

  // Reatom reads its global extensions from here when it starts.
  const images = new Map()
  let scheduled = false
  globalThis.__REATOM = [
    (target) => {
      const image = /^image#(.+?\.[a-z0-9]+)(?:\.|$)/i.exec(target.name)?.[1]
      if (image) {
        images.set(image, (images.get(image) ?? 0) + 1)
        if (!scheduled) {
          scheduled = true
          setTimeout(() => {
            scheduled = false
            parent.postMessage({ atomsPerImage: [...images.values()] }, location.origin)
          }, 300)
        }
      }
      return target
    },
  ]
}
