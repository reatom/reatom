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
