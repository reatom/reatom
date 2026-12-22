import { v1001 } from '../builds.js'

let sink
/** `make` returns [target, write]. One operation is a read, or a write and a read. */
const read = (make) => (core) => {
  const [target] = make(core)
  target()
  return (n) => {
    for (let i = 0; i < n; i++) sink = target()
  }
}
const writeAndRead = (make) => (core) => {
  const [target, write] = make(core)
  let value = 0
  return (n) => {
    for (let i = 0; i < n; i++) {
      write(++value)
      sink = target()
    }
  }
}

/** Library code: the match of a route nested 5 deep. */
function route({ reatomRoute, urlAtom }) {
  // The browser history allows only a few writes per second. Leave it out on both sides.
  urlAtom.sync.set(() => () => {})
  let last = reatomRoute({ path: 'a' })
  for (const path of ['b', 'c', ':id', 'e']) last = last.reatomRoute({ path })
  const go = (id) => urlAtom.set(new URL(`${location.origin}/a/b/c/${id}/e`))
  go(0)
  return [last, go]
}

/** 200 rows with a filter, sorting, paging and selection. */
function toolbar({ atom, computed }) {
  const rows = atom(
    Array.from({ length: 200 }, (_, i) => ({ id: i, name: `n${(i * 7) % 200}`, price: (i * 3) % 97 })),
    'rows',
  )
  const query = atom('', 'query')
  const sort = atom('name', 'sort')
  const page = atom(0, 'page')
  const size = atom(20, 'size')
  const selected = atom(new Set([1, 2]), 'selected')
  const filtered = computed(() => rows().filter((row) => row.name.includes(query())), 'filtered')
  const sorted = computed(() => {
    const key = sort()
    return filtered().toSorted((a, b) => (a[key] < b[key] ? -1 : 1))
  }, 'sorted')
  const pageCount = computed(() => Math.ceil(filtered().length / size()), 'pageCount')
  const current = computed(() => Math.min(page(), pageCount() - 1), 'current')
  const visible = computed(
    () => sorted().slice(current() * size(), (current() + 1) * size()),
    'visible',
  )
  const allSelected = computed(() => visible().every((row) => selected().has(row.id)), 'allSelected')
  const selectedRows = computed(() => filtered().filter((row) => selected().has(row.id)), 'selectedRows')
  const total = computed(() => selectedRows().reduce((sum, row) => sum + row.price, 0), 'total')
  const target = computed(
    () => ({
      all: allSelected(),
      count: selectedRows().length,
      total: total(),
      hasNext: current() < pageCount() - 1,
      shown: visible().length,
    }),
    'toolbar',
  )
  return [target, (value) => page.set(value % 5)]
}

/** 10 lines, subtotal, discount, shipping, tax and total. */
function order({ atom, computed }) {
  const lines = Array.from({ length: 10 }, (_, i) => ({ price: atom(i + 1), qty: atom(1) }))
  const coupon = atom(0.1, 'coupon')
  const lineTotals = lines.map((line) => computed(() => line.price() * line.qty()))
  const subtotal = computed(() => lineTotals.reduce((sum, line) => sum + line(), 0), 'subtotal')
  const discount = computed(() => subtotal() * coupon(), 'discount')
  const net = computed(() => subtotal() - discount(), 'net')
  const shipping = computed(() => (net() > 50 ? 0 : 5), 'shipping')
  const tax = computed(() => (net() + shipping()) * 0.2, 'tax')
  const total = computed(() => net() + shipping() + tax(), 'total')
  const canPay = computed(() => total() > 0 && net() > 0, 'canPay')
  const target = computed(
    () => ({
      subtotal: subtotal(),
      discount: discount(),
      net: net(),
      shipping: shipping(),
      tax: tax(),
      total: total(),
      canPay: canPay(),
    }),
    'summary',
  )
  return [target, (value) => lines[0].qty.set(1 + (value % 5))]
}

/** Each computed has one dependency, so nothing is shared. */
function chain({ atom, computed }) {
  const source = atom(0, 'source')
  let last = source
  for (let i = 0; i < 100; i++) {
    const dependency = last
    last = computed(() => dependency() + 1, `chain${i}`)
  }
  return [last, (value) => source.set(value)]
}

/** Both sides of each of 16 layers read both sides of the layer below. */
function diamond({ atom, computed }) {
  const source = atom(1, 'source')
  let left = source
  let right = source
  for (let i = 0; i < 16; i++) {
    const [l, r] = [left, right]
    left = computed(() => (l() + r()) % 1000, `left${i}`)
    right = computed(() => (l() - r()) % 1000, `right${i}`)
  }
  return [left, (value) => source.set(value)]
}

const models = [
  ['Route nested 5 deep', route],
  ['Table toolbar', toolbar],
  ['Order summary', order],
  ['Chain of 100 computeds, nothing shared', chain],
  ['Synthetic diamond of 16 layers', diamond],
]

export default {
  title: 'Reads without subscribers check a shared dependency once',
  summary:
    'Nobody subscribes to these models, so each read checks the dependencies. The first three are realistic: they gain microseconds for each read. The diamond at the end is synthetic.',
  artifact: 'https://github.com/reatom/reatom/pull/1444/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 't3/find-runtime-performance-improvement',
      commit: '594e4d0c24fab49f24e77f5f5965e98d4d9e4c13',
      packages: {
        '@reatom/core': '560f90fa5c741235b082b749a0327962e3ada550e0d35093c0994e6db234f7b4',
      },
    },
  ],
  scenarios: models.flatMap(([name, make]) => [
    { name: `${name}: read, nothing changed`, time: read(make) },
    { name: `${name}: write and read`, time: writeAndRead(make) },
  ]),
  notes: [
    'The chain has nothing to share, so it only pays for the new check. The pull request measured it about 6% slower. Forms are not on this page: they do not change.',
  ],
}
