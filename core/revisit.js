// Drain promise continuations without racing a wall-clock timeout.
export function tick() {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = () => {
      port1.close()
      port2.close()
      resolve()
    }
    port2.postMessage(null)
  })
}

export function compare(branch, commit, sha256, adapters = [{}, {}]) {
  const side = (label, branch, commit, sha256, extra) => ({
    label, branch, commit, packages: {},
    built: {
      '@reatom/core': { file: `packages/core/${commit}/index.js.gz`, sha256 },
      ...extra,
    },
  })
  return [
    side('Before', 'v1001', '19a477b2074d7e1ebf98dd142d0d0b429a39c948',
      'c144e1f65180e7d9b054238dfbd546c248c11642ad67f6cd95e2e525773cd5e7', adapters[0]),
    side('This PR', branch, commit, sha256, adapters[1]),
  ]
}

export function example(label, initial, check) {
  return {
    demoOrder: [label],
    demoHeight: '8rem',
    demo(core, libs, root) {
      const result = document.createElement('div')
      result.className = 'card'
      result.textContent = initial
      root.replaceChildren(result)
      return {
        steps: {
          async [label]() {
            const { value, ok } = await check(core, libs)
            result.className = ok ? 'banner' : 'banner failed'
            result.textContent = value
          },
        },
        stop() {},
      }
    },
  }
}
