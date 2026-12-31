export default {
  summary: 'Open the sample photos. Check the space in “coast calm.jpg” and the number of controls inside each photo button.',
  sample: {
    name: 'Photo controls',
    albums: {
      Coast: { hue: 190, files: ['coast calm.jpg', 'coast wind.jpg', 'coast rain.jpg', 'coast sun.jpg'] },
      Dunes: { hue: 28, files: ['dune 1.jpg', 'dune 2.jpg', 'dune 3.jpg', 'dune 4.jpg'] },
      Hills: { hue: 260, files: ['hill 1.jpg', 'hill 2.jpg', 'hill 3.jpg', 'hill 4.jpg'] },
    },
  },
  fact(document) {
    if (!document?.querySelector('[aria-label="Open coast calm.jpg"]')) return 'Press “Open” for the sample photos'
    const photos = document.querySelectorAll('[data-selected] [data-card-open], [data-selected][role="button"]')
    if (!photos.length) return 'Open the sample photos in grid or list view'
    let nested = 0
    for (const photo of photos) nested += photo.querySelectorAll('button').length
    // Read each rendered part. textContent would keep even a collapsed space.
    const caption = document.querySelector('[aria-label="Open coast calm.jpg"]')
      ?.closest('[data-selected]')?.querySelector('[data-name]')
    const count = nested + ' nested controls · ' + photos.length + ' photo buttons'
    if (!caption) return count
    // A narrow grid hides the entire label. Lay out a copy with the same
    // styles so innerText reports the rendered split instead of the raw text.
    const rendered = (element) => Array.from(element.children, (part) => part.innerText).join('')
    if (caption.getClientRects().length) return '“' + rendered(caption) + '” · ' + count
    const label = caption.cloneNode(true)
    label.style.cssText = 'position:fixed;left:-10000px;top:0'
    label.setAttribute('aria-hidden', 'true')
    document.body.append(label)
    const name = rendered(label)
    label.remove()
    return '“' + name + '” · ' + count
  },
  builds: [
    { label: 'Before', branch: 'v1001', commit: '9fb1345891fb133d290d483fddd3f4480e3987b9' },
    { label: 'This PR', branch: 't3/gallery-file-names-folder-order-card', commit: '5aa6c7e4a9b32807b2974b4dc40dea5f183d40d0' },
  ],
}
