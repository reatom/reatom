/**
 * `published`: the commit whose CI build is used when the commit itself has none.
 * CI publishes only commits that change a package. All three commits have
 * the same git trees: packages/core 840e868e, packages/react 7df5390a.
 */
const base = {
  published: '6fd8028ee51c51cbba2b543b801cdc2f5d0e17c3',
  why: 'the last commit on v1001 that changed these packages, their source is the same',
  packages: { '@reatom/core': '0b849957415c6eef6dc4608da03d4003d3f7eb9149bf51456bd10264fddc947c' },
  branch: 'v1001',
}

export const v1001 = {
  '60f81eab': { ...base, commit: '60f81eab7ac19b5b4d73bbe4bdb12d9ac570fbaf' },
  '4d324083': { ...base, commit: '4d32408397d8c219f8b9357d0972f1a9790a6cd6' },
}

/** A commit with the same `packages/core` as the base, so it uses the same published build. */
export const sameCore = ({ published, why, packages }) => ({ published, why, packages })

/** The same base with the React adapter, for pull requests that need it. */
export const withReact = (build) => ({
  ...build,
  packages: {
    ...build.packages,
    '@reatom/react': 'f0624174ba04cfcd972c687bf028e7e7a81d23c46e530e46649b488278f35996',
  },
})
