import { v1001 } from '../builds.js'

let sink = 0
const head = '358cffd1a2dfbf7dcc4a0c9f2964eab55031c7b1'
const { published } = v1001['4d324083']

/** Each created atom gets its own name, as in an app. */
const create = (make) => (core) => {
  let id = 0
  return (n) => {
    for (let i = 0; i < n; i++) sink += make(core, `item${++id}`) ? 1 : 0
  }
}

/** One write, and `count` computeds with a subscriber each. */
const updateSubscribers = (count) => ({ atom, computed, notify }) => {
  const source = atom(0, 'source')
  for (let i = 0; i < count; i++) {
    computed(() => source() + i, `reader${i}`).subscribe((value) => (sink += value))
  }
  let value = 0
  return (n) => {
    for (let i = 0; i < n; i++) {
      source.set(++value)
      notify()
    }
  }
}

/** One computed reads atoms of four kinds, and one of them changes. */
const updateMixed = (count) => ({ atom, computed, notify, reatomBoolean, reatomNumber }) => {
  const kinds = [
    (i) => atom(i, `plain${i}`),
    (i) => reatomNumber(i, `number${i}`),
    (i) => reatomBoolean(i % 2 === 0, `boolean${i}`),
    (i) => computed(() => i, `computed${i}`),
  ]
  const dependencies = Array.from({ length: count }, (_, i) => kinds[i % kinds.length](i))
  computed(() => {
    let sum = 0
    for (const dependency of dependencies) sum += Number(dependency())
    return sum
  }, 'sum').subscribe((value) => (sink += value))
  let value = 0
  return (n) => {
    for (let i = 0; i < n; i++) {
      dependencies[0].set(++value)
      notify()
    }
  }
}

export default {
  title: 'Named atoms take a third less memory in Chrome and Node',
  summary:
    'The gain is memory, and only in V8, the engine of Chrome and Node: one atom takes 345 instead of 517 bytes in Chromium. Safari and Bun save no memory and create atoms more slowly. A page cannot read its memory exactly, so this page shows times. The command for the memory is below.',
  artifact: 'https://github.com/reatom/reatom/pull/1456/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'perf/core-atom-name',
      commit: head,
      packages: {
        '@reatom/core': '333c84cd75b3c45c9d4d1705f18091a109b9c2af7f42cc41753abfad55ac2c5c',
      },
    },
  ],
  scenarios: [
    { name: 'Update 50 subscribers', time: updateSubscribers(50) },
    { name: 'Update a computed with 200 mixed dependencies', time: updateMixed(200) },
    { name: 'Create an atom', time: create(({ atom }, name) => atom(0, name)) },
    {
      name: 'Create a withAsyncData() query',
      time: create(({ action, withAsyncData }, name) =>
        action(async () => 1, name).extend(withAsyncData()),
      ),
    },
    {
      name: 'Create a form with 3 fields',
      time: create(({ reatomForm }, name) => reatomForm({ a: '', b: '', c: 0 }, { name })),
    },
  ],
  notes: [
    'This page creates very many atoms one after another. In that case the pull request is slower at creation, also in Chromium. In a fresh page with 1,000 queries there is no such difference. Both results are in the artifact.',
  ],
  commands: {
    title: 'Measure the memory in Node',
    text: `mkdir atom-memory && cd atom-memory && echo '{"type":"module"}' > package.json
npm install reatom-before@https://pkg.pr.new/@reatom/core@${published} \\
  reatom-after@https://pkg.pr.new/@reatom/core@${head}
curl -sSfO ${new URL('../node/atom-memory.mjs', import.meta.url)}
node atom-memory.mjs

# Result with Node 26.15.1
before  atom 968 B, computed 976 B, action 1123 B, query 16088 B, form 194964 B
after   atom 592 B, computed 600 B, action 771 B, query 11607 B, form 138115 B`,
  },
}
