// `@reatom/react` in a real browser: the page is a function of the atoms, the props and
// the local states. Each effect of a shown component runs once, of a hidden one never.
import { Mismatch, same } from './model.mjs'

const ATOMS = 4
const FLAGS = 2
const totals = { steps: 0, renders: 0, checks: 0 }
let programs = 0

const node = (r, depth) => {
  const kind = r.weighted({
    component: 5,
    atom: 2,
    getter: 3,
    local: 1.5,
    factory: 3,
    writer: 0.7,
  })
  return {
    kind,
    flag: r.int(FLAGS),
    yes: r.int(ATOMS),
    no: r.int(ATOMS),
    byProp: r.chance(0.35),
    sum: r.chance(0.25),
    deps: r.chance(0.5),
    memo: r.chance(0.3),
    ownProp: r.chance(0.3),
    show: r.weighted({ always: 5, state: 2, flag: 2 }),
    slot: r.int(3),
    inner:
      depth > 0
        ? Array.from({ length: r.int(3) }, () => node(r, depth - 1))
        : [],
  }
}
const step = (r, transitions) => ({
  op: r.weighted({
    set: 9,
    flag: 5,
    prop: 6,
    toggle: 4,
    click: 4,
    tick: 9,
    micro: 3,
    batch: 2,
    transition: transitions ? 4 : 0,
    remount: 0.7,
  }),
  a: r.int(12),
  b: r.int(12),
  v: r.int(10),
})

export default {
  generate(r, options = {}) {
    const transitions = options.transitions !== '0'
    return {
      strict: r.chance(0.5),
      tree: Array.from({ length: 1 + r.int(2) }, () => node(r, 2)),
      steps: Array.from({ length: 5 + r.int(25) }, () => step(r, transitions)),
    }
  },
  smaller(program) {
    const parts = (spec) => [
      ...spec.inner,
      ...spec.inner.map((_, i) => ({
        ...spec,
        inner: spec.inner.toSpliced(i, 1),
      })),
      ...spec.inner.flatMap((part, i) =>
        parts(part).map((less) => ({
          ...spec,
          inner: spec.inner.with(i, less),
        })),
      ),
      ...(spec.show === 'always' ? [] : [{ ...spec, show: 'always' }]),
      ...['byProp', 'sum', 'memo', 'ownProp', 'deps']
        .filter((key) => spec[key])
        .map((key) => ({ ...spec, [key]: false })),
    ]
    return [
      ...program.tree.flatMap((spec, i) =>
        parts(spec).map((less) => ({
          ...program,
          tree: program.tree.with(i, less),
        })),
      ),
      ...(program.tree.length > 1
        ? program.tree.map((_, i) => ({
            ...program,
            tree: program.tree.toSpliced(i, 1),
          }))
        : []),
      ...(program.strict ? [{ ...program, strict: false }] : []),
    ]
  },
  async run({ core, react, React, createRoot }, { strict, tree, steps }) {
    const { atom, action, effect, wrap, context } = core
    const {
      reatomComponent,
      reatomFactoryComponent,
      reatomContext,
      useAtom,
      useAction,
    } = react
    const h = React.createElement
    const name = `p${++programs}`
    const frame = context.start()
    const atoms = Array.from({ length: ATOMS }, (_, i) =>
      atom(i, `${name}.a${i}`),
    )
    const flags = Array.from({ length: FLAGS }, (_, i) =>
      atom(i === 0, `${name}.flag${i}`),
    )
    const m = {
      atoms: atoms.map((_, i) => i),
      flags: flags.map((_, i) => i === 0),
      p: 0,
      slots: [true, false, true],
    }
    const locals = [] // the local state of each component place
    let renders = 0
    const count = () => {
      totals.renders++
      if (++renders > 3000) throw new Mismatch('renders without end')
    }

    /** A component place of the tree with its expected text. */
    const build = (spec, path) => {
      const inner = spec.inner.map((each, i) => build(each, `${path}.${i}`))
      const place = {
        path,
        value: 0,
        base: 0,
        clicks: null,
        live: 0,
        wasShown: false,
      }
      if (['local', 'factory'].includes(spec.kind)) locals.push(place)
      const kids = (props) =>
        inner.map((each, i) =>
          h(each.View, { key: i, p: props.p, slots: props.slots }),
        )
      const box = (props, value) =>
        h(
          'i',
          { 'data-path': path },
          `${value}/${props.q ?? '-'} `,
          ...kids(props),
        )
      const read = (p) => {
        const main =
          atoms[
            spec.byProp ? p % ATOMS : flags[spec.flag]() ? spec.yes : spec.no
          ]()
        return spec.sum ? main * 10 + atoms[(spec.yes + 1) % ATOMS]() : main
      }
      let Inner
      if (spec.kind === 'component')
        Inner = reatomComponent(
          (props) => (count(), box(props, read(props.p))),
          `${name}.c${path}`,
        )
      if (spec.kind === 'writer')
        Inner = reatomComponent((props) => {
          count()
          const value = atoms[spec.yes]()
          const set = useAction((next) => atoms[spec.yes].set(next))
          React.useEffect(() => {
            if (value > 6) set(value % 5)
          }, [value])
          return box(props, value)
        }, `${name}.w${path}`)
      if (spec.kind === 'atom')
        Inner = (props) => (
          count(),
          box(
            props,
            useAtom(atoms[spec.byProp ? props.p % ATOMS : spec.yes])[0],
          )
        )
      if (spec.kind === 'getter')
        Inner = (props) => (
          count(),
          box(props, useAtom(() => read(props.p) + props.p * 100, [props.p])[0])
        )
      if (spec.kind === 'local')
        Inner = (props) => {
          count()
          const [value, set] = useAtom(5)
          place.clicks = () => set((x) => x + 1)
          return box(props, value)
        }
      if (spec.kind === 'factory')
        Inner = reatomFactoryComponent(
          (initProps) => {
            const local = atom(initProps.p * 100, `${name}.local`)
            effect(async () => {
              place.live++
              try {
                await wrap(new Promise(() => {}))
              } finally {
                place.live--
              }
            }, `${name}.live`)
            const add = wrap(
              action(() => local.set((x) => x + 1), `${name}.add`),
            )
            return (props) => {
              count()
              place.clicks = add
              return box(props, `${local()}:${read(props.p)}`)
            }
          },
          { name: `${name}.f${path}`, ...(spec.deps && { deps: ['p'] }) },
        )
      if (spec.memo) Inner = React.memo(Inner)
      const isShown = () =>
        spec.show === 'always' ||
        (spec.show === 'state' ? m.slots[spec.slot] : m.flags[spec.flag])
      const Gate =
        spec.show === 'flag'
          ? reatomComponent(
              (props) => (
                count(),
                flags[spec.flag]() ? h(Inner, props.inner) : null
              ),
              `${name}.g${path}`,
            )
          : null
      const View = (props) => {
        const next = {
          p: props.p,
          slots: props.slots,
          ...(spec.ownProp && { q: props.p }),
        }
        if (spec.show === 'state' && !props.slots[spec.slot]) return null
        return Gate ? h(Gate, { inner: next }) : h(Inner, next)
      }
      const valueNow = () => {
        const main =
          m.atoms[
            spec.byProp ? m.p % ATOMS : m.flags[spec.flag] ? spec.yes : spec.no
          ]
        return spec.sum ? main * 10 + m.atoms[(spec.yes + 1) % ATOMS] : main
      }
      return {
        View,
        place,
        /**
         * Updates the places, `isParentShown` says if the parent is on the
         * page.
         */
        expect(isParentShown) {
          const shown = isParentShown && isShown()
          if (
            shown &&
            (!place.wasShown ||
              (spec.kind === 'factory' && spec.deps && place.base !== m.p))
          ) {
            place.base = m.p
            place.value = spec.kind === 'local' ? 5 : m.p * 100
          }
          place.wasShown = shown
          const inside = inner.map((each) => each.expect(shown)).join('')
          if (!shown) return ''
          const value = {
            component: valueNow,
            writer: () => m.atoms[spec.yes],
            atom: () => m.atoms[spec.byProp ? m.p % ATOMS : spec.yes],
            getter: () => valueNow() + m.p * 100,
            local: () => place.value,
            factory: () => `${place.value}:${valueNow()}`,
          }[spec.kind]()
          return `<${value}/${spec.ownProp ? m.p : '-'} ${inside}>`
        },
        writers: (isParentShown) => {
          const shown = isParentShown && isShown()
          return [
            ...(shown && spec.kind === 'writer' ? [spec.yes] : []),
            ...inner.flatMap((each) => each.writers(shown)),
          ]
        },
        reads(isParentShown, used) {
          const shown = isParentShown && isShown()
          if (spec.show === 'flag' && isParentShown) used.add(flags[spec.flag])
          for (const each of inner) each.reads(shown, used)
          if (!shown || spec.kind === 'local') return
          if (spec.kind === 'writer') return void used.add(atoms[spec.yes])
          if (spec.kind === 'atom')
            return void used.add(atoms[spec.byProp ? m.p % ATOMS : spec.yes])
          if (!spec.byProp) used.add(flags[spec.flag])
          used.add(
            atoms[
              spec.byProp
                ? m.p % ATOMS
                : m.flags[spec.flag]
                  ? spec.yes
                  : spec.no
            ],
          )
          if (spec.sum) used.add(atoms[(spec.yes + 1) % ATOMS])
        },
      }
    }
    const parts = tree.map((spec, i) => build(spec, `${i}`))
    let setState
    const App = () => {
      const [state, set] = React.useState({ p: m.p, slots: m.slots })
      setState = set
      return h(
        'main',
        {},
        ...parts.map(({ View }, i) => h(View, { key: i, ...state })),
      )
    }
    const host = document.createElement('div')
    document.body.replaceChildren(host)
    const errors = []
    let root
    const mount = () => {
      root = createRoot(host, {
        onUncaughtError: (error) => errors.push(error),
        onRecoverableError: (error) => errors.push(error),
      })
      const app = h(reatomContext.Provider, { value: frame }, h(App))
      root.render(strict ? h(React.StrictMode, {}, app) : app)
    }
    const pause = () => new Promise((resolve) => setTimeout(resolve, 0))
    const quiet = async () => {
      for (let i = 0; i < 4; i++) await pause()
      await new Promise((resolve) =>
        requestIdleCallback(resolve, { timeout: 20 }),
      )
      await pause()
    }
    const print = (element) => {
      let text = ''
      for (const child of element.childNodes)
        text += child.nodeType === 3 ? child.data : `<${print(child)}>`
      return text
    }
    const check = () => {
      totals.checks++
      if (errors.length) throw errors[0]
      // Effects of shown writers run until nothing is too large.
      for (let i = 0; i < 5; i++)
        for (const index of parts.flatMap((part) => part.writers(true)))
          if (m.atoms[index] > 6) m.atoms[index] %= 5
      const expected = parts.map((part) => part.expect(true)).join('')
      const main = host.querySelector('main')
      same('page', main ? print(main) : 'nothing', expected)
      same(
        'atoms',
        frame.run(() => atoms.map((each) => core.peek(each))),
        m.atoms,
      )
      const used = new Set()
      for (const part of parts) part.reads(true, used)
      for (const each of [...atoms, ...flags])
        if (frame.run(() => core.isConnected(each)) !== used.has(each))
          throw new Mismatch(
            `an atom is ${used.has(each) ? 'not ' : ''}connected`,
          )
      for (const place of locals)
        if (place.isFactory ?? place.live)
          if (place.live !== (place.wasShown ? 1 : 0))
            throw new Mismatch(
              `the effect of a component runs ${place.live} times, the component is ${place.wasShown ? '' : 'not '}shown`,
            )
    }
    const slot = (i) => m.slots.with(i, !m.slots[i])
    const change = (next) => {
      Object.assign(m, next)
      const { p, slots } = m
      setState({ p, slots })
    }
    let isPending = false
    mount()
    await quiet()
    check()
    for (const [i, { op, a, b, v }] of steps.entries()) {
      totals.steps++
      renders = 0
      // React decides when it shows a transition, so only atom writes share its tick.
      if (
        op === 'transition' ||
        (isPending && !['set', 'micro'].includes(op))
      ) {
        await quiet()
        check()
        isPending = false
      }
      try {
        switch (op) {
          case 'set':
            frame.run(() => atoms[a % ATOMS].set(v))
            m.atoms[a % ATOMS] = v
            break
          case 'flag':
            frame.run(() => flags[a % FLAGS].set((x) => !x))
            m.flags = m.flags.with(a % FLAGS, !m.flags[a % FLAGS])
            break
          case 'batch':
            frame.run(() =>
              core.batch(() => {
                atoms[a % ATOMS].set(v)
                flags[b % FLAGS].set((x) => !x)
              }, true),
            )
            m.atoms[a % ATOMS] = v
            m.flags = m.flags.with(b % FLAGS, !m.flags[b % FLAGS])
            break
          case 'prop':
            change({ p: b % 5 })
            break
          case 'toggle':
            change({ slots: slot(a % 3) })
            break
          case 'transition':
            isPending = true
            React.startTransition(() =>
              change(b % 2 ? { p: a % 5 } : { slots: slot(a % 3) }),
            )
            break
          case 'click': {
            await quiet()
            check()
            const live = locals.filter((place) => place.wasShown)
            const place = live[a % (live.length || 1)]
            if (place) {
              place.clicks()
              place.value++
            }
            break
          }
          case 'micro':
            await null
            break
          case 'tick':
            await quiet()
            check()
            break
          case 'remount': {
            await quiet()
            check()
            root.unmount()
            await quiet()
            for (const each of [...atoms, ...flags])
              if (frame.run(() => core.isConnected(each)))
                throw new Mismatch('an atom stays connected after unmount')
            for (const place of locals) {
              if (place.live) throw new Mismatch('an effect runs after unmount')
              place.wasShown = false
            }
            mount()
            await quiet()
            check()
            break
          }
        }
      } catch (error) {
        error.where = `step ${i} ${op}`
        if (error instanceof Mismatch)
          error.message = `${error.where}: ${error.message}`
        throw error
      }
    }
    await quiet()
    check()
    root.unmount()
    await quiet()
    for (const each of [...atoms, ...flags])
      if (frame.run(() => core.isConnected(each)))
        throw new Mismatch('an atom stays connected after unmount')
    if (locals.some(({ live }) => live))
      throw new Mismatch('an effect runs after unmount')
  },
  isUnexpected: (error) => error?.name !== 'AbortError',
  stats() {
    const result = { ...totals }
    totals.steps = totals.renders = totals.checks = 0
    return result
  },
  faults: [
    {
      name: 'a component does not follow its atoms',
      edits: [
        [
          'import_react2.default.useLayoutEffect(mount, [mount, ...deps.map((dep) => props[dep])]);',
          '',
        ],
      ],
    },
    {
      name: 'a factory component does not stop its effects',
      edits: [['return () => instance2.abort();', '']],
    },
    {
      name: 'a getter of useAtom ignores its deps',
      edits: [['frame.run(depsAtom.set, userDeps);', '']],
    },
  ],
}
