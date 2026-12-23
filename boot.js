import { commit, packages } from './builds.js'

/** Downloads a published package and returns its code, if the SHA-256 is right. */
async function load(name, pinned) {
  const response = await fetch(`https://pkg.pr.new/${name}@${commit}`)
  if (!response.ok) throw new Error(`${name} answered ${response.status}`)
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'))
  const tar = new Uint8Array(await new Response(stream).arrayBuffer())
  const text = (from, length) => new TextDecoder().decode(tar.subarray(from, from + length)).split('\0')[0]
  for (let at = 0; at + 512 <= tar.length; ) {
    const file = text(at, 100)
    if (!file) break
    const size = parseInt(text(at + 124, 12), 8)
    if (file === 'package/dist/index.js') {
      const code = tar.slice(at + 512, at + 512 + size)
      const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', code))]
        .map((byte) => byte.toString(16).padStart(2, '0'))
        .join('')
      if (hash !== pinned) throw new Error(`${name} has SHA-256 ${hash}, but ${pinned} is pinned`)
      return URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
    }
    at += 512 + Math.ceil(size / 512) * 512
  }
  throw new Error(`${name} has no dist/index.js`)
}

try {
  const imports = { 'idb-keyval': 'https://cdn.jsdelivr.net/npm/idb-keyval@6.3.0/dist/index.js' }
  await Promise.all(Object.entries(packages).map(async ([name, hash]) => (imports[name] = await load(name, hash))))
  const map = document.createElement('script')
  map.type = 'importmap'
  map.textContent = JSON.stringify({ imports })
  document.head.append(map)
  await import('./app.js')
  document.documentElement.dataset.ready = commit
} catch (error) {
  const box = document.getElementById('error')
  box.hidden = false
  box.textContent = `The page did not start.\n${error}`
}
