// The build script finds the package paths in the bundled scenario.
const base = {
  file: 'packages/core/9c358a144a2532f6cb6e10d5f80045bde9dfa246/index.js.gz',
  sha256: '0b849957415c6eef6dc4608da03d4003d3f7eb9149bf51456bd10264fddc947c',
}

function side(label, branch, core, adapters = {}) {
  const first = Object.values(adapters)[0] ?? core
  return {
    label,
    branch,
    commit: first.file.split('/')[2],
    packages: {},
    built: { '@reatom/core': core, ...adapters },
  }
}

export function compare(branch, file, sha256) {
  return [
    side('As on v1001', 'v1001', base),
    side('With this PR', branch, { file, sha256 }),
  ]
}

// bundle-adapter.mjs verifies that both commits generated the same core file.
export function compareAdapters(branch, before, after) {
  return [
    side('As on v1001', 'v1001', base, before),
    side('With this PR', branch, base, after),
  ]
}

// Comparisons checked against v1001 after the gallery update.
export function compareD157(branch, commit, sha256, adapters = {}) {
  return [
    side('Before', 'v1001', {
      file: 'packages/core/d157da45f1f3f94a42cbf1d0df1fb9178b3c4587/index.js.gz',
      sha256: 'c144e1f65180e7d9b054238dfbd546c248c11642ad67f6cd95e2e525773cd5e7',
    }),
    side('This PR', branch, { file: `packages/core/${commit}/index.js.gz`, sha256 }),
  ].map((build, index) => {
    for (const [name, hashes] of Object.entries(adapters)) {
      const file = name === 'jsx' ? 'index' : 'browser'
      build.built['@reatom/' + name] = {
        file: `packages/${name}/${build.commit}/${file}.js.gz`,
        sha256: hashes[index],
      }
    }
    return build
  })
}
