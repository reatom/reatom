// The DOM of `@reatom/jsx` against a pure function of the state. Each part of the
// page is built together with a function that returns the nodes that must be there.
import { Mismatch, same, settle } from './model.mjs'

const VALUES = ['a', 'b', 'long text', 0, 5, '', null, true, false]
const TEXTS = 4
const FLAGS = 3
const LISTS = 2
let programs = 0
const totals = { steps: 0, checks: 0, nodes: 0 }

// ------------------------------------------------------------ random templates
const props = (r) => {
  const result = {}
  const add = (chance, key, value) => r.chance(chance) && (result[key] = value)
  add(0.25, 'class:on', r.int(FLAGS))
  // The docs forbid a reactive `class` next to `class:*`.
  if (!('class:on' in result)) add(0.2, 'class', [r.int(FLAGS), r.int(FLAGS)])
  add(0.2, 'style:width', r.int(FLAGS))
  add(0.2, 'attr:data-x', r.int(TEXTS))
  add(0.15, 'title', r.int(TEXTS))
  add(0.15, 'spread', r.int(FLAGS))
  add(0.4, 'ref', true)
  add(0.2, 'click', true)
  return result
}
const many = (r, depth, options) =>
  Array.from({ length: 1 + r.int(3) }, () => node(r, depth - 1, options))
const node = (r, depth, options) => {
  const kind =
    depth <= 0
      ? r.weighted({ text: 1, atom: 3 })
      : r.weighted({
          text: 2,
          atom: 4,
          cond: 4,
          frag: 1.5,
          el: 4,
          list: 4,
          array: 1,
          input: 1,
        })
  if (kind === 'text') return { kind, value: r.pick(['x', 'y ', 'z']) }
  if (kind === 'atom') return { kind, i: r.int(TEXTS), call: r.chance(0.3) }
  if (kind === 'cond')
    return {
      kind,
      flag: r.int(FLAGS),
      mode: r.pick(['new', 'cached', 'component']),
      yes: node(r, depth - 1, options),
      no: r.chance(0.4) ? node(r, depth - 1, options) : null,
    }
  if (kind === 'frag') return { kind, inner: many(r, depth, options) }
  if (kind === 'el')
    return {
      kind,
      tag: r.pick(['div', 'p', 'button']),
      props: props(r),
      inner: many(r, depth, options),
    }
  if (kind === 'array') return { kind }
  if (kind === 'input') return { kind }
  const row = {
    root: r.weighted({ li: 5, frag: 1.5 }),
    input: r.chance(0.5),
    props: props(r),
    cond: r.chance(0.3) ? r.int(FLAGS) : null,
    nested: depth > 1 && r.chance(0.25),
    text: r.chance(0.5),
  }
  return {
    kind,
    list: r.int(LISTS),
    filter: r.chance(0.3) ? r.int(FLAGS) : null,
    row,
    // The types forbid a list next to other children, but not in a condition
    // or a fragment. Then other children are allowed too.
    wrap: options.wrap ? r.weighted({ none: 2, cond: 1, frag: 1 }) : 'none',
    flag: r.int(FLAGS),
    before: r.chance(0.3),
    after: r.chance(0.3),
  }
}

const step = (r) => ({
  op: r.weighted({
    text: 7,
    flag: 8,
    create: 4,
    insert: 4,
    remove: 5,
    removeMany: 2,
    move: 5,
    moveMany: 3,
    swap: 4,
    clear: 1,
    back: 4,
    label: 4,
    child: 3,
    array: 2,
    type: 2,
    focus: 3,
    click: 2,
    tick: 14,
    notify: 2,
  }),
  i: r.int(12),
  a: r.int(12),
  b: r.int(12),
  n: 1 + r.int(3),
  v: r.pick(VALUES),
})

// ----------------------------------------------------------- build and expect
const textOf = (value) =>
  typeof value === 'boolean' || value == null ? '' : String(value)

const page = ({ core, jsx }, name) => {
  const { atom, computed, reatomLinkedList, reatomListFilter, reatomListMap } =
    core
  const { h, hf } = jsx
  const w = {
    texts: Array.from({ length: TEXTS }, (_, i) =>
      atom('t' + i, `${name}.text${i}`),
    ),
    flags: Array.from({ length: FLAGS }, (_, i) =>
      atom(i === 0, `${name}.flag${i}`),
    ),
    array: atom(['k', 'l'], `${name}.array`),
    lists: Array.from({ length: LISTS }, (_, i) =>
      reatomLinkedList((item) => item, `${name}.list${i}`),
    ),
    items: [],
    inputs: [],
    refs: [],
    buttons: [],
  }
  const m = (w.model = {
    texts: w.texts.map((_, i) => 't' + i),
    flags: w.flags.map((_, i) => i === 0),
    array: ['k', 'l'],
    lists: w.lists.map(() => []),
  })
  let nextId = 1
  w.item = () => {
    const id = nextId++
    const item = {
      id,
      label: atom(`i${id}`, `${name}.label`),
      children: reatomLinkedList((child) => child, `${name}.children`),
    }
    w.items.push({ item, label: `i${id}`, children: [] })
    return item
  }
  w.of = (item) => w.items.find((each) => each.item === item)

  const input = () => {
    const el = h('input', {})
    const entry = { el, value: '' }
    w.inputs.push(entry)
    return {
      value: el,
      expect: (used) => [{ tag: 'input', is: el, inner: [], attrs: {} }],
    }
  }
  const element = (tag, spec, inner) => {
    const own = {}
    const watch = { ref: null, clicks: 0 }
    let el
    if (spec['class:on'] !== undefined)
      own['class:on'] = w.flags[spec['class:on']]
    if (spec.class)
      own.class = [
        { first: w.flags[spec.class[0]] },
        () => (w.flags[spec.class[1]]() ? 'second' : ''),
      ]
    if (spec['style:width'] !== undefined)
      own['style:width'] = () => (w.flags[spec['style:width']]() ? '5px' : null)
    if (spec['attr:data-x'] !== undefined)
      own['attr:data-x'] = w.texts[spec['attr:data-x']]
    if (spec.title !== undefined) own.title = w.texts[spec.title]
    if (spec.spread !== undefined)
      own.$spread = () => ({
        'attr:data-s': w.flags[spec.spread]() ? '1' : '2',
      })
    if (spec.ref) {
      const ref = { mounted: 0, el: null }
      own.ref = (target) => {
        if (target !== el) throw new Mismatch('ref got another element')
        ref.mounted++
        return () => void ref.mounted--
      }
      w.refs.push((watch.ref = ref))
    }
    if (spec.click) {
      own['on:click'] = () => void watch.clicks++
      w.buttons.push(watch)
    }
    el = watch.el = h(tag, own, ...inner.map((part) => part.value))
    if (watch.ref) watch.ref.el = el
    return {
      value: el,
      expect: (used) => {
        const attrs = {}
        const flag = (i) => (used.add(w.flags[i]), m.flags[i])
        const text = (i) => (used.add(w.texts[i]), m.texts[i])
        const classes = []
        if (spec.class) {
          if (flag(spec.class[0])) classes.push('first')
          if (flag(spec.class[1])) classes.push('second')
        }
        if (spec['class:on'] !== undefined && flag(spec['class:on']))
          classes.push('on')
        if (classes.length) attrs.class = classes.sort().join(' ')
        if (spec['style:width'] !== undefined && flag(spec['style:width']))
          attrs.width = '5px'
        if (
          spec['attr:data-x'] !== undefined &&
          text(spec['attr:data-x']) != null
        )
          attrs['data-x'] = String(m.texts[spec['attr:data-x']])
        if (spec.title !== undefined)
          attrs.title = String(text(spec.title) ?? '')
        if (spec.spread !== undefined)
          attrs['data-s'] = flag(spec.spread) ? '1' : '2'
        return [
          {
            tag,
            is: el,
            attrs,
            inner: inner.flatMap((part) => part.expect(used)),
          },
        ]
      },
    }
  }
  const atomPart = (target, read, call) => ({
    value: call ? () => target() : target,
    expect: (used) => (used.add(target), [textOf(read())]),
  })
  const cond = (flag, mode, yes, no) => {
    const target = w.flags[flag]
    const cache = new Map()
    let shown
    const branch = (value) => {
      if (mode === 'cached' && cache.has(value)) return cache.get(value)
      const make = value ? yes : no
      const part = make && make()
      cache.set(value, part)
      return part
    }
    const render = () => {
      const value = target()
      const part = branch(value)
      shown = { value, part }
      // A fragment gives its nodes away once, so it is built again by the page.
      return part ? part.value : null
    }
    if (mode === 'cached') (branch(true), branch(false))
    return {
      value: render,
      expect: (used) => {
        used.add(target)
        if (!shown || shown.value !== m.flags[flag])
          throw new Mismatch('a condition did not run again')
        return shown.part ? shown.part.expect(used) : []
      },
    }
  }
  const listPart = (source, read, row, filter) => {
    const rows = new Map()
    const visible =
      filter === null
        ? source
        : reatomListFilter(
            source,
            computed(() => {
              const isAll = w.flags[filter]()
              return (item) => isAll || item.id % 2 === 0
            }, `${name}.predicate`),
          )
    const mapped = reatomListMap(
      visible,
      (item) => {
        if (rows.has(item))
          throw new Mismatch(`the row ${item.id} is rendered again`)
        const entry = w.of(item)
        const inner = [atomPart(item.label, () => entry.label)]
        if (row.text) inner.push({ value: 'static', expect: () => ['static'] })
        if (row.input) inner.push(input())
        if (row.cond !== null)
          inner.push(
            cond(
              row.cond,
              'new',
              () => element('b', {}, [{ value: 'yes', expect: () => ['yes'] }]),
              null,
            ),
          )
        if (row.nested) {
          const nested = listPart(
            item.children,
            () => entry.children,
            {
              root: 'li',
              input: false,
              props: {},
              cond: null,
              nested: false,
              text: false,
            },
            null,
          )
          inner.push(element('ul', {}, [nested]))
        }
        const part =
          row.root === 'li'
            ? element('li', row.props, inner)
            : {
                value: h(hf, {}, ...inner.map((each) => each.value)),
                expect: (used) => inner.flatMap((each) => each.expect(used)),
              }
        rows.set(item, part)
        return part.value
      },
      `${name}.rows`,
    )
    return {
      value: mapped,
      expect: (used) => {
        used.add(source)
        if (filter !== null) used.add(w.flags[filter])
        return read()
          .filter(
            (item) => filter === null || m.flags[filter] || item.id % 2 === 0,
          )
          .flatMap((item) => {
            const part = rows.get(item)
            if (!part) throw new Mismatch(`the row ${item.id} is not rendered`)
            return part.expect(used)
          })
      },
    }
  }
  const build = (spec) => {
    switch (spec.kind) {
      case 'text':
        return { value: spec.value, expect: () => [spec.value] }
      case 'atom':
        return atomPart(w.texts[spec.i], () => m.texts[spec.i], spec.call)
      case 'input':
        return input()
      case 'array':
        return {
          value: () => w.array().map((item) => h('i', {}, item)),
          expect: (used) => (
            used.add(w.array),
            m.array.map((item) => ({ tag: 'i', attrs: {}, inner: [item] }))
          ),
        }
      case 'frag': {
        const inner = spec.inner.map(build)
        return {
          value: h(hf, {}, ...inner.map((part) => part.value)),
          expect: (used) => inner.flatMap((part) => part.expect(used)),
        }
      }
      case 'el':
        return element(spec.tag, spec.props, spec.inner.map(build))
      case 'cond': {
        const make = (part) =>
          part &&
          (() => {
            if (spec.mode !== 'component') return build(part)
            let result
            const Component = () => (result = build(part)).value
            return {
              value: h(Component, {}),
              expect: (used) => result.expect(used),
            }
          })
        // A cached fragment has no nodes left after its first use, the docs keep only elements.
        const cacheable = [spec.yes, spec.no].every(
          (part) => !part || ['el', 'input', 'list'].includes(part.kind),
        )
        return cond(
          spec.flag,
          spec.mode === 'cached' && !cacheable ? 'new' : spec.mode,
          make(spec.yes),
          make(spec.no),
        )
      }
      case 'list': {
        const rows = listPart(
          w.lists[spec.list],
          () => m.lists[spec.list],
          spec.row,
          spec.filter,
        )
        const nothing = { value: 'nothing', expect: () => ['nothing'] }
        const isOpen = w.flags[spec.flag]
        const inner =
          spec.wrap === 'none'
            ? [rows]
            : spec.wrap === 'frag'
              ? [{ value: h(hf, {}, rows.value), expect: rows.expect }]
              : [
                  {
                    value: () => (isOpen() ? rows.value : nothing.value),
                    expect: (used) => {
                      used.add(isOpen)
                      return (m.flags[spec.flag] ? rows : nothing).expect(used)
                    },
                  },
                ]
        const child = (tag) =>
          element(tag, {}, [{ value: tag, expect: () => [tag] }])
        if (spec.wrap !== 'none' && spec.before) inner.unshift(child('header'))
        if (spec.wrap !== 'none' && spec.after) inner.push(child('footer'))
        return element('ul', {}, inner)
      }
    }
  }
  w.build = build
  return w
}

// -------------------------------------------------------------- read the page
const read = (parent) => {
  const result = []
  for (const child of parent.childNodes) {
    if (child.nodeType === 8) continue
    if (child.nodeType === 3) {
      result.push(child.data)
      continue
    }
    const attrs = {}
    const classes = [...child.classList].sort().join(' ')
    if (classes) attrs.class = classes
    if (child.style.width) attrs.width = child.style.width
    for (const key of ['data-x', 'title', 'data-s', 'data-reatom-error'])
      if (child.hasAttribute(key)) attrs[key] = child.getAttribute(key)
    result.push({
      tag: child.nodeName.toLowerCase(),
      is: child,
      attrs,
      inner: read(child),
    })
  }
  return result
}
const joined = (nodes) => {
  const result = []
  for (const each of nodes) {
    if (typeof each !== 'string') result.push(each)
    else if (typeof result.at(-1) === 'string') result.push(result.pop() + each)
    else if (each) result.push(each)
  }
  return result
}
const print = (nodes) =>
  joined(nodes)
    .map((each) => {
      if (typeof each === 'string') return each
      const attrs = Object.entries(each.attrs)
        .filter(([key, value]) => key !== 'title' || value)
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([key, value]) => ` ${key}=${value}`)
        .join('')
      return `<${each.tag}${attrs}>${print(each.inner)}</>`
    })
    .join('')
const sameNodes = (real, expected) => {
  real = joined(real).filter((each) => typeof each !== 'string')
  expected = joined(expected).filter((each) => typeof each !== 'string')
  expected.forEach((each, i) => {
    totals.nodes++
    if (each.is && real[i].is !== each.is)
      throw new Mismatch(`another node: <${each.tag}> was replaced`)
    sameNodes(real[i].inner, each.inner)
  })
}

export default {
  async prepare() {
    if (globalThis.document) return
    const { JSDOM } = await import('jsdom')
    const { window } = new JSDOM('<!doctype html><body></body>', {
      pretendToBeVisual: false,
    })
    globalThis.window = window
    globalThis.document = window.document
  },
  generate(r, options = {}) {
    const settings = { wrap: options.wrap !== '0' }
    return {
      settings,
      targets: Array.from({ length: 1 + r.int(2) }, () => node(r, 3, settings)),
      start: [r.int(4), r.int(4)],
      steps: Array.from({ length: 6 + r.int(35) }, () => step(r)),
    }
  },
  async run(bundle, { targets, start, steps }) {
    const { core, jsx } = bundle
    await settle()
    core.context.reset()
    document.body.replaceChildren()
    jsx.DEBUG.set(false)
    const w = page(bundle, `p${++programs}`)
    const m = w.model
    const removed = m.lists.map(() => [])
    start.forEach((count, l) => {
      const items = Array.from({ length: count }, w.item)
      w.lists[l].createMany(items.map((item) => [item]))
      m.lists[l] = items
    })
    const host = document.createElement('main')
    document.body.append(host)
    const parts = targets.map(w.build)
    const root = jsx.h('section', {}, ...parts.map((part) => part.value))
    const { unmount } = jsx.mount(host, root)
    let focus = null

    const check = () => {
      totals.checks++
      const used = new Set()
      const expected = parts.flatMap((part) => part.expect(used))
      const real = read(root)
      same('page', print(real), print(expected))
      sameNodes(real, expected)
      const all = [
        ...w.texts,
        ...w.flags,
        w.array,
        ...w.lists,
        ...w.items.flatMap(({ item }) => [item.label, item.children]),
      ]
      for (const each of all)
        if (core.isConnected(each) !== used.has(each))
          throw new Mismatch(
            `${each.name.replace(/^p\d+\./, '').replace(/#?\d+$/, '')} is ${used.has(each) ? 'not connected, but the page shows it' : 'connected, but the page does not show it'}`,
          )
      for (const each of w.buttons) each.seen ||= each.el.isConnected
      for (const { mounted, el } of w.refs)
        if (mounted !== (el.isConnected ? 1 : 0))
          throw new Mismatch(
            `ref ran ${mounted} times without a cleanup, the element is ${el.isConnected ? '' : 'not '}on the page`,
          )
      for (const { el, value } of w.inputs)
        if (el.value !== value)
          throw new Mismatch(
            `an input lost its text: ${el.value}, expected ${value}`,
          )
      if (focus) {
        if (!focus.el.isConnected) focus = null
        else if (document.activeElement !== focus.el)
          throw new Mismatch('the focus is lost')
        else if (focus.el.selectionStart !== focus.at)
          throw new Mismatch('the selection is lost')
      }
    }
    const apply = ({ op, i, a, b, n, v }) => {
      const l = i % LISTS
      const list = w.lists[l]
      const items = m.lists[l]
      const anchor =
        b % (items.length + 1) === 0
          ? null
          : items[(b % (items.length + 1)) - 1]
      const place = (moved) => {
        const rest = m.lists[l].filter((item) => !moved.includes(item))
        rest.splice(anchor ? rest.indexOf(anchor) + 1 : 0, 0, ...moved)
        m.lists[l] = rest
      }
      const drop = (gone) => (
        removed[l].push(...gone),
        (m.lists[l] = m.lists[l].filter((item) => !gone.includes(item)))
      )
      const one = items[a % (items.length || 1)]
      switch (op) {
        case 'text':
          return (w.texts[i % TEXTS].set(v), void (m.texts[i % TEXTS] = v))
        case 'flag':
          return (
            w.flags[i % FLAGS].set((x) => !x),
            void (m.flags[i % FLAGS] = !m.flags[i % FLAGS])
          )
        case 'array': {
          const next = Array.from({ length: a % 4 }, (_, k) => `${b}${k}`)
          return (w.array.set(next), void (m.array = next))
        }
        case 'create': {
          const item = w.item()
          return (list.create(item), void (m.lists[l] = [...items, item]))
        }
        case 'insert': {
          const fresh = Array.from({ length: n }, w.item)
          return (list.insertMany(fresh, anchor), place(fresh))
        }
        case 'back': {
          const old = removed[l].splice(a % (removed[l].length || 1), n)
          return old.length
            ? (list.insertMany(old, anchor), place(old))
            : undefined
        }
        case 'clear':
          return (list.clear(), void drop(items))
        case 'remove':
          return one && (list.remove(one), void drop([one]))
        case 'removeMany': {
          const gone = items.filter((_, k) => (k + a) % (n + 1) === 0)
          return (list.removeMany(gone), void drop(gone))
        }
        case 'move':
          return one && one !== anchor && (list.move(one, anchor), place([one]))
        case 'moveMany': {
          const run = items.slice(a % (items.length || 1)).slice(0, n)
          return (
            run.length &&
            !run.includes(anchor) &&
            (list.moveMany(run, anchor), place(run))
          )
        }
        case 'swap': {
          const other = items[b % (items.length || 1)]
          return (
            one &&
            (list.swap(one, other),
            void (m.lists[l] = items.map((x) =>
              x === one ? other : x === other ? one : x,
            )))
          )
        }
        case 'label':
          return one && (one.label.set(v), void (w.of(one).label = v))
        case 'child': {
          if (!one) return
          const entry = w.of(one)
          if (b % 3 === 0 && entry.children.length) {
            const child = entry.children[0]
            one.children.remove(child)
            entry.children = entry.children.slice(1)
          } else if (b % 3 === 1 && entry.children.length > 1) {
            const child = entry.children.at(-1)
            one.children.move(child, null)
            entry.children = [child, ...entry.children.slice(0, -1)]
          } else {
            const child = w.item()
            one.children.create(child)
            entry.children = [...entry.children, child]
          }
          return
        }
        case 'type': {
          const entry = w.inputs[a % (w.inputs.length || 1)]
          if (entry) entry.el.value = entry.value = `typed${b}`
          if (entry && focus?.el === entry.el)
            focus.at = entry.el.selectionStart
          return
        }
        case 'focus': {
          const live = w.inputs.filter(({ el }) => el.isConnected)
          const entry = live[a % (live.length || 1)]
          if (!entry) return
          entry.el.focus()
          const at = Math.min(1, entry.value.length)
          entry.el.setSelectionRange(at, at)
          return void (focus = { el: entry.el, at })
        }
        case 'notify':
          core.notify()
          // The row is already gone, even if it comes back in this tick.
          if (focus && !focus.el.isConnected) focus = null
          return
      }
    }
    const click = (a) => {
      const button = w.buttons[a % (w.buttons.length || 1)]
      if (!button) return
      if (!button.seen) return // it was never on the page, so it is not suspended
      const before = w.buttons.map(({ clicks }) => clicks)
      button.el.dispatchEvent(new window.Event('click', { bubbles: false }))
      same(
        'clicks',
        w.buttons.map(({ clicks }, i) => clicks - before[i]),
        w.buttons.map((each) =>
          each === button && button.el.isConnected ? 1 : 0,
        ),
      )
    }
    await settle()
    check()
    for (const [i, current] of steps.entries()) {
      totals.steps++
      try {
        if (
          current.op === 'tick' ||
          current.op === 'click' ||
          current.op === 'focus'
        ) {
          await settle()
          await settle()
          check()
        }
        if (current.op === 'click') click(current.a)
        else if (current.op !== 'tick') apply(current)
      } catch (error) {
        error.where = `step ${i} ${current.op}`
        if (error instanceof Mismatch)
          error.message = `${error.where}: ${error.message}`
        throw error
      }
    }
    await settle()
    await settle()
    check()
    unmount()
    await settle()
    const live = [
      ...w.texts,
      ...w.flags,
      w.array,
      ...w.lists,
      ...w.items.map(({ item }) => item.label),
    ].find((each) => core.isConnected(each))
    if (live) throw new Mismatch('stays connected after unmount')
    if (w.refs.some(({ mounted }) => mounted))
      throw new Mismatch('a ref has no cleanup after unmount')
  },
  /** Programs with a smaller page: a part is replaced by its child or removed. */
  smaller(program) {
    const without = (record, key) =>
      Object.fromEntries(
        Object.entries(record).filter(([each]) => each !== key),
      )
    const parts = (spec) => {
      const result = []
      if (spec.inner) {
        result.push(...spec.inner)
        spec.inner.forEach((part, i) => {
          if (spec.inner.length > 1)
            result.push({ ...spec, inner: spec.inner.toSpliced(i, 1) })
          for (const less of parts(part))
            result.push({ ...spec, inner: spec.inner.with(i, less) })
        })
      }
      if (spec.kind === 'cond') {
        result.push(spec.yes)
        if (spec.no) result.push(spec.no, { ...spec, no: null })
        for (const less of parts(spec.yes)) result.push({ ...spec, yes: less })
        for (const less of spec.no ? parts(spec.no) : [])
          result.push({ ...spec, no: less })
      }
      for (const key of Object.keys(spec.props ?? {}))
        result.push({ ...spec, props: without(spec.props, key) })
      if (spec.kind === 'list') {
        const { row } = spec
        if (spec.filter !== null) result.push({ ...spec, filter: null })
        if (spec.wrap !== 'none') result.push({ ...spec, wrap: 'none' })
        if (spec.before) result.push({ ...spec, before: false })
        if (spec.after) result.push({ ...spec, after: false })
        const simple = {
          input: false,
          cond: null,
          nested: false,
          text: false,
          root: 'li',
        }
        for (const key in simple)
          if (row[key] !== simple[key])
            result.push({ ...spec, row: { ...row, [key]: simple[key] } })
        for (const key of Object.keys(row.props))
          result.push({
            ...spec,
            row: { ...row, props: without(row.props, key) },
          })
      }
      return result
    }
    return program.targets.flatMap((target, i) =>
      parts(target).map((less) => ({
        ...program,
        targets: program.targets.with(i, less),
      })),
    )
  },
  isUnexpected: (error) => error?.name !== 'AbortError',
  stats() {
    const result = { ...totals }
    totals.steps = totals.checks = totals.nodes = 0
    return result
  },
  faults: [
    {
      name: 'a swap of two rows with a row between uses the wrong place',
      edits: [['place([a], bNext);', 'place([a], aNext);']],
    },
    {
      name: 'a removed node keeps its subscriptions',
      edits: [
        [
          'while (unsubscribe = meta.unsubscribes?.pop())',
          'while (!meta.unsubscribes && (unsubscribe = undefined))',
        ],
      ],
    },
    {
      name: 'the focus is not restored after a move',
      edits: [
        [
          'if (focused?.isConnected && dom.document.activeElement !== focused)',
          'if (false)',
        ],
      ],
    },
  ],
}
