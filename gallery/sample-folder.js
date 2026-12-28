// Runs before the gallery build and changes nothing in it. It gives the preview:
// 1. a folder of generated photos behind the "Open folder" button. The folder is
//    in the private file system of this site, so the handle is a real one;
// 2. a count of the atoms and actions that each image creates.
{
  const own = window.name === 'own-folder'
  const native = window.showDirectoryPicker?.bind(window)

  const album = (name) =>
    Array.from({ length: 16 }, (_, i) => `${name} ${String(i + 1).padStart(2, '0')}.jpg`)
  // A pull request can define its own folder: { name, albums: { album: { hue, files } } }
  const sample = parent.sampleFolder ?? {
    name: 'Sample photos',
    albums: {
      Coast: { hue: 200, files: album('Coast') },
      Mountains: { hue: 260, files: album('Mountains') },
      Dunes: { hue: 28, files: album('Dunes') },
    },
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
    const folder = await root.getDirectoryHandle(sample.name, { create: true })
    let seed = 1
    for (const [name, { hue, files }] of Object.entries(sample.albums)) {
      const directory = await folder.getDirectoryHandle(name, { create: true })
      for (const fileName of files) {
        const blobSeed = seed++ * 7919
        const file = await directory.getFileHandle(fileName, { create: true })
        if ((await file.getFile()).size > 0) continue
        const stream = await file.createWritable()
        const real = parent.samplePhotos?.[fileName]
        await stream.write(real ? await (await fetch(real)).blob() : await photo(hue, blobSeed))
        await stream.close()
      }
    }
    // The gallery may restore a previous folder on startup. A new scan
    // needs its own totals, even when the user opens the same folder again.
    images = new Map()
    return folder
  }

  window.showDirectoryPicker = (options) =>
    own && native
      ? native(options)
      : sampleFolder().catch((error) => {
          // Safari has no file storage in private tabs. Without this, nothing happens.
          const note = document.getElementById('preview-note')
          note?.append(document.createElement('br'), 'This tab cannot store the photos. Open the page in a normal, not a private tab.')
          throw error
        })

  // Reatom reads its global extensions from here when it starts.
  // The standalone demo starts counting only after Open supplies its sample.
  let images = own || window !== parent ? new Map() : null
  let scheduled = false
  globalThis.__REATOM = [
    (target) => {
      const image = /^image#(.+?\.[a-z0-9]+)(?:\.|$)/i.exec(target.name)?.[1]
      if (images && image) {
        images.set(image, (images.get(image) ?? 0) + 1)
        if (!scheduled) {
          scheduled = true
          setTimeout(() => {
            scheduled = false
            if (images.size) parent.postMessage({ atomsPerImage: [...images.values()] }, location.origin)
          }, 300)
        }
      }
      return target
    },
  ]
}
