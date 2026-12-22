// Runs inside one iframe. The iframe has its own `globalThis`, so the shared
// state that Reatom keeps in `globalThis.__REATOM` belongs to one build only.

const hex = (buffer) =>
  [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('')
const sha256 = async (bytes) => hex(await crypto.subtle.digest('SHA-256', bytes))

/** Returns one file from an npm tarball. */
async function unpack(response, path) {
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'))
  const tar = new Uint8Array(await new Response(stream).arrayBuffer())
  const text = (from, length) =>
    new TextDecoder().decode(tar.subarray(from, from + length)).split('\0')[0]
  for (let at = 0; at + 512 <= tar.length; ) {
    const name = text(at, 100)
    if (!name) break
    const size = parseInt(text(at + 124, 12), 8)
    if (name === path) return tar.slice(at + 512, at + 512 + size)
    at += 512 + Math.ceil(size / 512) * 512
  }
  throw new Error(`${path} is not in the package`)
}

let core
let scenarios
const running = new Map()

window.loadBuild = async ({ url, sha256: pinned }, scenarioUrl) => {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url} answered ${response.status}`)
  const bytes = await unpack(response, 'package/dist/index.js')
  const hash = await sha256(bytes)
  if (hash !== pinned) {
    throw new Error(`The build has SHA-256 ${hash}, but ${pinned} is pinned`)
  }

  if (globalThis.__REATOM) throw new Error('Another Reatom copy is on this page')
  const blob = URL.createObjectURL(new Blob([bytes], { type: 'text/javascript' }))
  core = await import(blob)
  scenarios = (await import(scenarioUrl)).default.scenarios

  // Taken from the running functions, not from the downloaded text.
  const sources = Object.keys(core)
    .sort()
    .filter((key) => typeof core[key] === 'function')
    .map((key) => `${key}:${Function.prototype.toString.call(core[key])}`)
  const code = await sha256(new TextEncoder().encode(sources.join('\n')))
  return { hash, code, runtime: globalThis.__REATOM }
}

/** Runs `n` operations of a time scenario and returns the time in ms. */
window.runBatch = (index, n) => {
  let run = running.get(index)
  if (!run) running.set(index, (run = scenarios[index].time(core)))
  const start = performance.now()
  run(n)
  return performance.now() - start
}
window.endScenario = (index) => running.delete(index)

/** Runs a scenario with an exact result instead of a time. */
window.runCheck = (index) => scenarios[index].check(core)
