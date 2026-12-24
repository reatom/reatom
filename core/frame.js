// Runs inside one iframe. The iframe has its own `globalThis`, so the shared
// state that Reatom keeps in `globalThis.__REATOM` belongs to one build only.
// This is a classic script, because the import map must come before any module.
{
  const libraries = {
    // The only bare import of @reatom/core, used by the IndexedDB persistence.
    'idb-keyval': 'https://cdn.jsdelivr.net/npm/idb-keyval@6.3.0/dist/index.js',
    // The asterisk keeps the imports of `react` and `scheduler` bare.
    react: 'https://esm.sh/react@19.3.1',
    'react/jsx-runtime': 'https://esm.sh/*react@19.3.1/jsx-runtime',
    'react-dom': 'https://esm.sh/*react-dom@19.3.1',
    'react-dom/client': 'https://esm.sh/*react-dom@19.3.1/client',
    scheduler: 'https://esm.sh/scheduler@0.28.0',
    preact: 'https://esm.sh/preact@10.29.8',
    'preact/hooks': 'https://esm.sh/*preact@10.29.8/hooks',
    '@preact/signals-core': 'https://esm.sh/@preact/signals-core@1.15.0',
    '@preact/signals': 'https://esm.sh/*@preact/signals@2.12.0',
    vue: 'https://esm.sh/vue@3.5.21',
    '@vue/server-renderer': 'https://esm.sh/@vue/server-renderer@3.5.21?external=vue',
    // Lit names its own parts with open ranges, so they are pinned too.
    ...Object.fromEntries(
      ['', '/html.js', '/async-directive.js'].map((path) => [
        `lit${path}`,
        `https://esm.sh/lit@2.8.0${path}?deps=@lit/reactive-element@1.6.3,lit-element@3.3.3,lit-html@2.8.0`,
      ]),
    ),
  }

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

  /**
   * Returns the verified code of a package as a blob URL. It downloads a published
   * package from `url`. `code` is a file that was built from the source instead.
   */
  async function verified({ name, url, code, sha256: pinned }) {
    let bytes
    if (code === undefined) {
      const response = await fetch(url)
      if (!response.ok) throw new Error(`${url} answered ${response.status}`)
      bytes = await unpack(response, 'package/dist/index.js')
    } else if (code.gzip) {
      const data = Uint8Array.from(atob(code.gzip), (c) => c.charCodeAt(0))
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
      bytes = new Uint8Array(await new Response(stream).arrayBuffer())
    } else {
      bytes = new TextEncoder().encode(code)
    }
    const hash = await sha256(bytes)
    if (hash !== pinned) {
      throw new Error(`${url ?? name} has SHA-256 ${hash}, but ${pinned} is pinned`)
    }
    return URL.createObjectURL(new Blob([bytes], { type: 'text/javascript' }))
  }

  let core
  let libs = {}
  let config
  let demo
  const running = new Map()

  /** `packages`: [{ name, url or code, sha256 }] */
  window.loadBuild = async (packages, scenarioUrl) => {
    if (globalThis.__REATOM) throw new Error('Another Reatom copy is on this page')
    const imports = { ...libraries }
    await Promise.all(
      packages.map(async (item) => {
        imports[item.name] = await verified(item)
      }),
    )
    const map = document.createElement('script')
    map.type = 'importmap'
    map.textContent = JSON.stringify({ imports })
    document.head.append(map)

    core = await import('@reatom/core')
    // The embedded React bundle exports its own React and renderer together
    // with the adapter. Only published packages need the separate imports.
    if (packages.some(({ name, url }) => name === '@reatom/react' && url)) {
      const [React, dom, reatomReact] = await Promise.all([
        import('react'),
        import('react-dom/client'),
        import('@reatom/react'),
      ])
      libs = { React: React.default, createRoot: dom.createRoot, reatomReact }
    }
    config = (await import(scenarioUrl)).default
    // For a scenario that runs the same verified build in a worker.
    libs.coreUrl = imports['@reatom/core']
    // The exports of these modules go to the scenarios. A later module wins.
    if (config.libs) {
      const modules = []
      for (const name of config.libs) modules.push(await import(name))
      Object.assign(libs, ...modules)
    }
    // The modules in use must be the ones that come from the verified bytes.
    for (const { name } of packages) {
      if ((await import(name)) !== (await import(imports[name]))) {
        throw new Error(`${name} does not come from the verified package`)
      }
    }
    return { runtime: globalThis.__REATOM }
  }

  /** Runs `n` operations of a time scenario and returns the time in ms. */
  window.runBatch = (index, n) => {
    let run = running.get(index)
    if (!run) running.set(index, (run = config.scenarios[index].time(core, libs)))
    const start = performance.now()
    run(n)
    return performance.now() - start
  }
  window.endScenario = (index) => running.delete(index)

  /** Runs a scenario with an exact result instead of a time. */
  window.runCheck = async (index) => {
    const scenario = config.scenarios[index]
    // JSX and Preact both export h. Solid and Preact both export reatomContext.
    // Keep each group's adapter exports local to its checks.
    if (!scenario.libs) return scenario.check(core, libs)
    const modules = await Promise.all(scenario.libs.map((name) => import(name)))
    return scenario.check(core, Object.assign({}, libs, ...modules))
  }

  /** Starts the live demo again and returns the names of its buttons. */
  window.startDemo = () => {
    demo?.stop()
    demo = config.demo(core, libs, document.querySelector('#root'))
    return Object.keys(demo.steps)
  }
  window.demoStep = (name) => demo.steps[name]()
}
