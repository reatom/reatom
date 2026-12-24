// Both copies of dist/index.js are inside the page. The build script reads the
// full package paths from the bundled scenario, including this shared base.
function side(label, branch, file, sha256) {
  return {
    label,
    branch,
    commit: file.split('/')[2],
    packages: {},
    built: { '@reatom/core': { file, sha256 } },
  }
}

export function compare(branch, file, sha256) {
  return [
    side(
      'As on v1001',
      'v1001',
      'packages/core/9c358a144a2532f6cb6e10d5f80045bde9dfa246/index.js.gz',
      '0b849957415c6eef6dc4608da03d4003d3f7eb9149bf51456bd10264fddc947c',
    ),
    side('With this PR', branch, file, sha256),
  ]
}
