// Bundle the browser exports from dist/index.js with esbuild 0.28.2.
// Keep @reatom/core external so each iframe uses its own verified core.
function build(label, branch, commit, core, telemetry) {
  return {
    label, branch, commit, packages: {},
    built: {
      '@reatom/core': { file: `packages/core/${commit}/index.js.gz`, sha256: core },
      '@reatom/opentelemetry': {
        file: `packages/opentelemetry/${commit}/browser.js.gz`,
        sha256: telemetry,
      },
    },
  }
}

export function telemetryBuilds(branch, commit, core, telemetry) {
  return [
    build(
      'Before', 'v1001', '19a477b2074d7e1ebf98dd142d0d0b429a39c948',
      'c144e1f65180e7d9b054238dfbd546c248c11642ad67f6cd95e2e525773cd5e7',
      '6eaebd920a3853cce31f92e5711cf1ad65de96c8112bab9cc7d7de2296d4eb54',
    ),
    build('This PR', branch, commit, core, telemetry),
  ]
}

// A visitor can press a demo button while the checks run. Only one operation
// at a time may change the iframe's stack, instrumentation or fetch function.
let pending = Promise.resolve()
export function oneAtATime(run) {
  const result = pending.then(run)
  pending = result.catch(() => {})
  return result
}
