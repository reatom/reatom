// Linked lists against plain arrays. The expected order is an array of the same
// node objects. The expected value of each helper is calculated from that array.
import { Mismatch, same, settle } from './harness.mjs'

const LISTS = [
  'list',
  'filter',
  'filterBy',
  'rows',
  'freshRows',
  'rowsOfFilter',
  'filterOfRows',
  'windowRows',
]
const TARGETS = [
  ...LISTS,
  'sum',
  'sumOfFilter',
  'view',
  'viewOfFilter',
  'byKey',
  'virtual',
  'virtualSized',
]

const step = (r, options, depth = 0) => {
  const op = r.weighted({
    create: 6,
    createMany: 3,
    insertMany: 4,
    reinsert: 5,
    remove: 7,
    removeMany: 4,
    swap: 5,
    move: 6,
    moveMany: 5,
    clear: 1.5,
    replace: 1,
    value: 3,
    threshold: 3,
    lens: 2,
    on: 6,
    off: 5,
    tick: depth ? 0 : 16,
    notify: depth ? 0 : 5,
    batch: depth ? 0 : 3,
    action: depth ? 0 : 2,
    trim: 1,
    boom: 1,
    measure: 2,
    scroll: 2,
    read: 5,
    failed: options.rollback && !depth ? 6 : 0,
  })
  const base = { op, a: r.int(12), b: r.int(12), n: 1 + r.int(3) }
  if (op === 'batch' || op === 'action' || op === 'failed')
    base.steps = Array.from({ length: 1 + r.int(4) }, () => step(r, options, 1))
  return base
}

const world = (core, targets, name) => {
  const {
    atom,
    computed,
    reatomLinkedList,
    reatomListFilter,
    reatomListMap,
    reatomListReduce,
    reatomListView,
    reatomListVirtual,
  } = core
  const need = (...names) => names.some((n) => targets.includes(n))
  const list = reatomLinkedList(
    {
      create: (id) => ({ id, value: atom(id % 7, `${name}.value`) }),
      key: 'id',
    },
    name,
  )
  const threshold = atom(1, `${name}.threshold`)
  const offset = atom(0, `${name}.offset`)
  const limit = atom(3, `${name}.limit`)
  const flags = { boom: false }
  const fail = (node) => {
    if (flags.boom && node.id % 5 === 0) throw new Error('boom')
    return node
  }
  const log = [] // calls of the hooks of `rows`
  const w = { list, threshold, offset, limit, flags, log, atoms: { list } }
  const t = w.atoms
  if (need('filter'))
    t.filter = reatomListFilter(
      list,
      (node) => node.id % 3 !== 0,
      `${name}.filter`,
    )
  if (need('filterBy', 'rowsOfFilter', 'sumOfFilter', 'viewOfFilter')) {
    const predicate = computed(() => {
      const level = threshold()
      return (node) => node.id % 4 >= level
    }, `${name}.predicate`)
    t.filterBy = reatomListFilter(list, predicate, `${name}.filterBy`)
  }
  if (need('rows', 'filterOfRows'))
    t.rows = reatomListMap(list, (node) => ({ origin: fail(node) }), {
      name: `${name}.rows`,
      onCreate: (row) => log.push(['+', row]),
      onRemove: (row) => log.push(['-', row]),
      onClear: () => log.push(['clear']),
    })
  if (need('freshRows'))
    t.freshRows = reatomListMap(list, (node) => ({ origin: fail(node) }), {
      name: `${name}.freshRows`,
      cache: false,
    })
  if (need('rowsOfFilter'))
    t.rowsOfFilter = reatomListMap(
      t.filterBy,
      (node) => ({ origin: fail(node) }),
      `${name}.rowsOfFilter`,
    )
  if (need('filterOfRows'))
    t.filterOfRows = reatomListFilter(
      t.rows,
      (row) => row.origin.id % 2 === 0,
      `${name}.filterOfRows`,
    )
  if (need('sum'))
    t.sum = reatomListReduce(list, (node) => node.value(), `${name}.sum`)
  if (need('sumOfFilter'))
    t.sumOfFilter = reatomListReduce(
      t.filterBy,
      (node) => node.value(),
      `${name}.sumOfFilter`,
    )
  if (need('view', 'windowRows'))
    t.view = reatomListView(list, { offset, limit }, `${name}.view`)
  if (need('viewOfFilter'))
    t.viewOfFilter = reatomListView(
      t.filterBy,
      { offset, limit },
      `${name}.viewOfFilter`,
    )
  if (need('windowRows'))
    t.windowRows = reatomListMap(
      t.view,
      (node) => ({ origin: node }),
      `${name}.windowRows`,
    )
  if (need('virtual'))
    t.virtual = reatomListVirtual(
      list,
      { itemSize: 10, viewportSize: 25, overscan: 1 },
      `${name}.virtual`,
    )
  if (need('virtualSized'))
    t.virtualSized = reatomListVirtual(
      list,
      {
        itemSize: (node) => 5 + (node.id % 3) * 5,
        viewportSize: 25,
        overscan: 1,
      },
      `${name}.virtualSized`,
    )
  if (need('byKey')) t.byKey = list.map
  return w
}

const ids = (nodes) => nodes.map((node) => node?.id ?? node?.origin?.id ?? null)
let programs = 0
const totals = { steps: 0, reads: 0 }

// One context: the arrays, and what the subscribers of this context got.
const session = (core, w, targets) => {
  const { peek, changesSince, getListNext, getListPrev } = core
  let nodes = []
  const removed = []
  const known = new Set()
  const values = new Map()
  const model = {
    threshold: 1,
    offset: 0,
    limit: 3,
    sizes: new Map(),
    sizesUniform: new Map(),
  }
  const subs = [] // { target, off, replica, version, last }
  let nextId = 1
  let trimming = null
  let recover = false

  const at = (i) => nodes[i % nodes.length]
  const passes = (node) => node.id % 4 >= model.threshold
  const slice = (list) => list.slice(model.offset, model.offset + model.limit)
  const expected = {
    list: () => nodes,
    filter: () => nodes.filter((node) => node.id % 3 !== 0),
    filterBy: () => nodes.filter(passes),
    rows: () => nodes,
    freshRows: () => nodes,
    rowsOfFilter: () => nodes.filter(passes),
    filterOfRows: () => nodes.filter((node) => node.id % 2 === 0),
    windowRows: () => slice(nodes),
    sum: () => nodes.reduce((sum, node) => sum + values.get(node), 0),
    sumOfFilter: () =>
      nodes.filter(passes).reduce((sum, node) => sum + values.get(node), 0),
    view: () => slice(nodes),
    viewOfFilter: () => slice(nodes.filter(passes)),
    byKey: () => nodes,
  }
  const failing = (target) =>
    w.flags.boom &&
    ['rows', 'freshRows', 'rowsOfFilter', 'filterOfRows'].includes(target)

  const walk = (target, state) => {
    const size = expected[target]().length
    const forward = []
    for (let node = state.head; node; node = getListNext(state, node)) {
      forward.push(node)
      if (forward.length > size + 20)
        throw new Mismatch(
          `${target} has an endless chain: ${show(ids(forward.slice(0, 12)))}, expected ${show(ids(expected[target]()))}`,
        )
    }
    const backward = []
    for (
      let node = state.tail;
      node && backward.length < size + 20;
      node = getListPrev(state, node)
    )
      backward.unshift(node)
    return { forward, backward }
  }
  const show = (value) => JSON.stringify(value)

  const check = (target) => {
    if (failing(target)) return
    totals.reads++
    const atom = w.atoms[target]
    if (target.startsWith('virtual')) {
      const sizeOf =
        target === 'virtual'
          ? (node) => model.sizesUniform.get(node) ?? 10
          : (node) => model.sizes.get(node) ?? 5 + (node.id % 3) * 5
      const { items, offset, size } = peek(atom)
      const total = nodes.reduce((sum, node) => sum + sizeOf(node), 0)
      same(`${target} size`, size, nodes.length)
      same(
        `${target} items`,
        ids(items),
        ids(nodes.slice(offset, offset + items.length)),
      )
      same(`${target} totalSize`, peek(atom.totalSize), total)
      const start = nodes
        .slice(0, offset)
        .reduce((sum, node) => sum + sizeOf(node), 0)
      const inside = items.reduce((sum, node) => sum + sizeOf(node), 0)
      same(
        `${target} padding`,
        peek(atom.padding),
        nodes.length
          ? { before: start, after: total - start - inside }
          : { before: 0, after: 0 },
      )
      const scroll = peek(atom.scrollOffset)
      if (scroll < 0 || scroll > Math.max(0, total - 25))
        throw new Mismatch(`${target} scroll is outside: ${scroll} of ${total}`)
      if (
        nodes.length &&
        (start > scroll || start + inside < Math.min(total, scroll + 25))
      )
        throw new Mismatch(
          `${target} does not cover the viewport: ${start}..${start + inside}, scroll ${scroll}`,
        )
      return
    }
    const want = expected[target]()
    if (target.startsWith('sum')) return same(target, peek(atom), want)
    if (target.startsWith('view')) {
      const view = peek(atom)
      const source = target === 'view' ? nodes : nodes.filter(passes)
      same(
        target,
        [ids(view.items), view.offset, view.size],
        [ids(want), Math.min(model.offset, source.length), source.length],
      )
      return
    }
    if (target === 'byKey')
      return void same(
        target,
        [...peek(atom)].map(([key, node]) => [key, node.id]),
        want.map((node) => [node.id, node.id]),
      )
    const state = peek(atom)
    const { forward, backward } = walk(target, state)
    const isRow = want.length > 0 && forward[0]?.origin !== undefined
    const origins = isRow ? forward.map((row) => row.origin) : forward
    same(`${target} forward`, ids(forward), ids(want))
    if (origins.some((node, i) => node !== want[i]))
      throw new Mismatch(`${target} has other nodes`)
    same(`${target} backward`, ids(backward), ids(want))
    same(`${target} size`, state.size, want.length)
    same(`${target} array`, ids(peek(atom.array)), ids(want))
    if (target === 'list')
      for (const node of known)
        if (peek(() => w.list.has(node)) !== nodes.includes(node))
          throw new Mismatch(`list.has is wrong: node ${node.id}`)
    if (target === 'rows') {
      const present = new Set()
      for (const [kind, row] of w.log)
        if (kind === 'clear') present.clear()
        else if (kind === '+') {
          if (present.has(row))
            throw new Mismatch(`rows.onCreate ran twice: ${row.origin.id}`)
          present.add(row)
        } else if (!present.delete(row))
          throw new Mismatch(`rows.onRemove without onCreate: ${row.origin.id}`)
      same(
        'rows hooks',
        [...present].map((row) => row.origin.id).sort(),
        ids(want).sort(),
      )
    }
  }

  const subscribe = (target) => {
    const sub = {
      target,
      replica: [],
      version: undefined,
      last: undefined,
      calls: 0,
    }
    const isList = LISTS.includes(target)
    sub.off = w.atoms[target].subscribe(
      (state) => {
        if (++sub.calls > 500)
          throw new Mismatch(`${target} notifies without end`)
        sub.last = state
        if (!isList) return
        // A renderer: it applies the published changes, as the JSX package does.
        const changes = changesSince(sub.version, state)
        sub.version = state.version
        if (!changes) return void (sub.replica = walk(target, state).forward)
        for (const change of changes) {
          let { replica } = sub
          const place = (moved, after) => {
            const index = after === null ? 0 : replica.indexOf(after) + 1
            if (after !== null && index === 0)
              throw new Mismatch(`${target} change has an unknown anchor`)
            replica.splice(index, 0, ...moved)
          }
          if (change.kind === 'clear') sub.replica = []
          else if (change.kind === 'swap') {
            const [i, j] = [
              replica.indexOf(change.a),
              replica.indexOf(change.b),
            ]
            ;[replica[i], replica[j]] = [change.b, change.a]
          } else {
            if (change.kind !== 'insert')
              sub.replica = replica = replica.filter(
                (node) => !change.nodes.includes(node),
              )
            if (change.kind !== 'remove') place(change.nodes, change.after)
          }
        }
      },
      () => {},
    )
    subs.push(sub)
  }
  const checkSubs = () => {
    for (const { target, replica, last } of subs) {
      if (failing(target) || target.startsWith('virtual')) continue
      const want = expected[target]()
      if (LISTS.includes(target))
        same(`subscriber of ${target}`, ids(replica), ids(want))
      else if (target.startsWith('sum'))
        same(`subscriber of ${target}`, last, want)
      else if (target.startsWith('view'))
        same(`subscriber of ${target}`, ids(last.items), ids(want))
      else if (target === 'byKey')
        same(`subscriber of ${target}`, [...last.keys()], ids(want))
    }
  }
  const settled = () => {
    checkSubs()
    targets.forEach(check)
  }

  const add = (added) => {
    for (const node of added) {
      known.add(node)
      if (!values.has(node)) values.set(node, node.id % 7)
    }
    return added
  }
  const drop = (gone) => {
    removed.push(...gone)
    nodes = nodes.filter((node) => !gone.includes(node))
  }
  const place = (moved, after) => {
    const rest = nodes.filter((node) => !moved.includes(node))
    rest.splice(after ? rest.indexOf(after) + 1 : 0, 0, ...moved)
    nodes = rest
  }
  const fresh = (n) =>
    Array.from({ length: n }, () => ({
      id: nextId++,
      value: core.atom(0, 'value'),
    }))
  const prepared = (n) =>
    fresh(n).map((node) => (node.value.set(node.id % 7), node))

  const apply = ({ op, a, b, n, steps }) => {
    totals.steps++
    const { list } = w
    const anchor =
      b % (nodes.length + 1) === 0 ? null : nodes[(b % (nodes.length + 1)) - 1]
    switch (op) {
      case 'create':
        return void nodes.push(...add([list.create(nextId++)]))
      case 'createMany':
        return void nodes.push(
          ...add(list.createMany(Array.from({ length: n }, () => [nextId++]))),
        )
      case 'insertMany':
        return void place(add(list.insertMany(prepared(n), anchor)), anchor)
      case 'reinsert': {
        const back = removed.splice(a % (removed.length || 1), n)
        return void place(list.insertMany(back, anchor), anchor)
      }
      case 'replace': {
        const next = add(prepared(n))
        list.set(list.initiateFromState(next))
        removed.push(...nodes)
        return void (nodes = next)
      }
      case 'clear':
        return (list.clear(), drop(nodes))
      case 'value':
      case 'remove':
      case 'removeMany':
      case 'swap':
      case 'move':
      case 'moveMany': {
        if (!nodes.length) return
        const node = at(a)
        if (op === 'value') return (node.value.set(b), void values.set(node, b))
        if (op === 'remove')
          return (same('remove', list.remove(node), true), drop([node]))
        if (op === 'removeMany') {
          const many = nodes.filter((_, i) => (i + a) % (n + 1) === 0)
          return (
            same('removeMany', list.removeMany(many), many.length),
            drop(many)
          )
        }
        if (op === 'swap') {
          const other = at(b)
          list.swap(node, other)
          return void (nodes = nodes.map((x) =>
            x === node ? other : x === other ? node : x,
          ))
        }
        if (op === 'move') {
          list.move(node, anchor)
          return node === anchor ? undefined : place([node], anchor)
        }
        const start = a % nodes.length
        const run = nodes.slice(start, start + n)
        if (run.includes(anchor)) return
        list.moveMany(run, anchor)
        return place(run, anchor)
      }
      case 'threshold':
        return (w.threshold.set(a % 4), void (model.threshold = a % 4))
      case 'lens':
        return (
          w.offset.set(a % 6),
          w.limit.set(b % 6),
          Object.assign(model, { offset: a % 6, limit: b % 6 }),
          undefined
        )
      case 'on':
        return subscribe(targets[a % targets.length])
      case 'off':
        return void subs.splice(a % (subs.length || 1), 1)[0]?.off()
      case 'batch':
        return core.batch(() => steps.forEach(apply), true)
      case 'action':
        return core.action(() => steps.forEach(apply), 'group')()
      case 'failed': {
        const before = nodes
        const save = core
          .action(() => {
            steps
              .filter(({ op }) => !['value', 'threshold', 'lens'].includes(op))
              .forEach(apply)
            throw new Error('save failed')
          }, 'save')
          .extend(core.withTransaction())
        try {
          save()
        } catch (error) {
          if (error.message !== 'save failed') throw error
        }
        return void (nodes = before)
      }
      case 'trim':
        // A subscriber that writes: it keeps at most four nodes.
        if (trimming) return (trimming(), void (trimming = null))
        trimming = list.subscribe(({ size }) => {
          if (size > 4) apply({ op: 'remove', a: 0 })
        })
        return
      case 'boom':
        w.flags.boom = !w.flags.boom
        // A computed that failed runs again only after a change. One of four new
        // nodes passes each filter.
        if (!w.flags.boom) apply({ op: 'createMany', n: 4 })
        return
      case 'measure':
        for (const [target, sizes] of [
          ['virtual', model.sizesUniform],
          ['virtualSized', model.sizes],
        ])
          if (w.atoms[target] && nodes.length)
            (w.atoms[target].measure(at(a), 1 + b * 3),
              sizes.set(at(a), 1 + b * 3))
        return
      case 'scroll':
        for (const target of ['virtual', 'virtualSized'])
          w.atoms[target]?.scrollTo(a * 9)
        return
      case 'read':
        return check(targets[a % targets.length])
      case 'notify':
        return (core.notify(), settled())
    }
  }
  return {
    apply,
    settled,
    checkAll: () => targets.forEach(check),
    async end() {
      settled()
      subs.splice(0).forEach(({ off }) => off())
      trimming?.()
      trimming = null
      core.notify()
      for (const [name, atom] of Object.entries(w.atoms))
        if (core.isConnected(atom))
          throw new Mismatch(`${name} stays connected`)
      // Read again after the disconnect, a program can end with an old cache.
      targets.forEach(check)
    },
  }
}

export default {
  generate: (r, options = {}) => ({
    contexts: Number(options.contexts ?? 1),
    everyStep: r.chance(0.35),
    rollback: !!options.rollback,
    targets:
      options.rollback && r.chance(0.5)
        ? ['list']
        : [
            'list',
            ...new Set(
              Array.from({ length: 1 + r.int(3) }, () =>
                r.pick(TARGETS.slice(1)),
              ),
            ),
          ],
    steps: Array.from({ length: 8 + r.int(40) }, () => ({
      ...step(r, options),
      c: r.int(Number(options.contexts ?? 1)),
    })),
  }),
  async run(core, { targets, steps, everyStep, contexts, rollback }) {
    const name = `p${++programs}`
    const w = world(core, targets, name)
    if (rollback) w.list.extend(core.withRollback())
    const frames =
      contexts > 1
        ? Array.from({ length: contexts }, () => core.context.start())
        : [{ run: (cb) => cb() }]
    // Each context has its own nodes and flags, the atoms are shared.
    const sessions = frames.map((frame) => {
      const own = contexts > 1 ? { ...w, flags: { boom: false }, log: [] } : w
      return {
        frame,
        s: session(
          core,
          own,
          contexts > 1 ? targets.filter((t) => t !== 'rows') : targets,
        ),
      }
    })
    const errors = []
    for (const [i, current] of steps.entries()) {
      const { frame, s } = sessions[current.c % sessions.length]
      if (contexts > 1 && current.op === 'boom') continue
      try {
        if (current.op === 'tick') {
          await settle()
          for (const each of sessions) each.frame.run(each.s.settled)
        } else {
          frame.run(() => s.apply(current))
          if (everyStep)
            for (const each of sessions) each.frame.run(each.s.checkAll)
        }
      } catch (error) {
        error.where = `step ${i} ${current.op}`
        if (error instanceof Mismatch)
          error.message = `${error.where}: ${error.message}`
        throw error
      }
    }
    await settle()
    for (const { frame, s } of sessions) await frame.run(() => s.end())
    if (errors.length) throw errors[0]
  },
  stats() {
    const result = { ...totals }
    totals.steps = totals.reads = 0
    return result
  },
  faults: [
    {
      name: 'moveRange does not update the tail',
      edits: [['else state.tail = left;', 'else ;']],
    },
    {
      name: 'changesSince ignores older commits of the tick',
      edits: [['for (let i = chain.length; i--;', 'for (let i = 1; i--;']],
    },
    {
      name: 'reatomListFilter places a moved node after a hidden neighbour',
      edits: [
        [
          'while (cursor && (!isVisible(cursor) || toPlace.has(cursor)))',
          'while (cursor && toPlace.has(cursor))',
        ],
      ],
    },
  ],
}
