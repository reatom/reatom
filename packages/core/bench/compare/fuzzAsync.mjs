/**
 * Like `fuzz.mjs`, for the async layer: `effect`, `wrap`, `withAbort`,
 * `withAsync`, `withAsyncData`, abort propagation and rejections. The mode `on`
 * mixes the baseline and the current core on one page. `node fuzzAsync.mjs
 * [count] [firstSeed] [single|two|on|no|late|lateon|lateno]`
 */
import { kernel, runSeeds, seeds } from './build.mjs'
await runSeeds(async (check) => {
  // The trace handlers can consume uncaught errors. Only a completed run can pass.
  process.exitCode = 1
  const { count, first } = seeds(500)
  const mode = process.argv[4] ?? 'single'
  const compile = (code) => new Function(`${code};return R`)
  const mk = {
    o: compile(await kernel(true)),
    n: compile(await kernel()),
  }
  const plan = {
    single: ['o', 'n'],
    self: ['o', 'o'],
    two: ['oo', 'nn'],
    on: ['oo', 'on'],
    no: ['oo', 'no'],
    late: ['oo', 'nn'],
    lateon: ['oo', 'on'],
    lateno: ['oo', 'no'],
  }[mode]
  if (!Array.isArray(plan)) throw new Error('Unknown mode: ' + mode)
  let out = []
  const strip = (s) =>
    String(s)
      .replace(/#\d+/g, '#N')
      .replace(/\(node:\d+\)|rejection id: \d+|\s*\(Use `node .*\)/g, '')
  process.on('unhandledRejection', (e) =>
    out.push('UNHANDLED ' + strip(e?.message)),
  )
  process.on('uncaughtException', (e) =>
    out.push('UNCAUGHT ' + strip(e?.message)),
  )
  console.error = (...a) =>
    out.push('cerr ' + strip(a.map((x) => x?.message ?? x).join(' ')))
  const realLog = console.log
  console.log = (...a) =>
    out.push('clog ' + strip(a.map((x) => x?.message ?? x).join(' ')))
  const show = (v, depth = 0) =>
    v instanceof Promise
      ? 'Promise'
      : v instanceof Error
        ? `Err(${v.message})`
        : typeof v === 'function'
          ? 'fn:' + v.name
          : Array.isArray(v)
            ? depth > 3
              ? '[..]'
              : '[' + v.map((x) => show(x, depth + 1)) + ']'
            : v && typeof v === 'object'
              ? depth > 2
                ? '{..}'
                : '{' +
                  Object.keys(v).map((k) => k + ':' + show(v[k], depth + 1)) +
                  '}'
              : typeof v + ':' + String(v)

  async function program(Rs, seed, late) {
    let s = seed * 2654435761
    const rnd = (n) => {
      s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) | 0
      return ((s ^ (s >>> 13)) >>> 0) % n
    }
    const pick = (a) => a[rnd(a.length)]
    const R = () => pick(Rs)
    const say = (...a) => out.push(strip(a.map((x) => show(x)).join(' ')))
    const attempt = (label, cb) => {
      try {
        const v = cb()
        say(label, '=', v)
        if (v instanceof Promise)
          v.then(
            (x) => say(label, 'resolved', x),
            (e) => say(label, 'rejected', e),
          )
        return v
      } catch (e) {
        say(label, '!', e instanceof Promise ? 'promise' : e)
      }
    }
    const pend = []
    const later = (tag) => {
      const k = rnd(5)
      if (k === 0) return Promise.resolve(tag)
      if (k === 1) return tag
      return new Promise((res, rej) => pend.push({ tag, res, rej }))
    }
    const atoms = [0, 1, 2].map((i) => R().atom(rnd(3), `a${i}`))
    const par = R().computed(() => atoms[0]() % 2, 'par')
    const nodes = [...atoms, par]
    const strat = ['last-in-win', 'first-in-win', 'finally', 'manual']
    const targets = [],
      actions = []
    // async / sync bodies
    const body = (name, depth) => {
      const kind = rnd(9),
        r = R(),
        d1 = pick(nodes),
        d2 = pick(nodes),
        listen = rnd(3),
        errs = rnd(6),
        nest = rnd(4),
        usesMemo = rnd(3),
        other = rnd(20),
        wrapFn = rnd(4)
      const core = async (args) => {
        say('body', name, args, d1())
        if (usesMemo === 0)
          say(
            'memo',
            name,
            r.memo(() => d2() + 1),
          )
        if (listen === 0)
          r.abortVar.subscribe((e) => {
            say('aborted', name, e)
            const t = [...targets, ...actions][other]
            if (t?.abort) attempt('chain ' + t.name, () => t.abort('chain'))
          })
        if (wrapFn === 0)
          saved.push([
            name,
            r.wrap((x) => {
              say('wrapped', name, x)
              return atoms[0]()
            }),
          ])
        if (nest === 0 && depth < 2) {
          const e = r.effect(body(name + '.in', depth + 1), name + '.in')
          if (rnd(3) === 0) subs.push(e.unsubscribe)
        }
        const v = await r.wrap(later(name))
        say('after', name, v, d2())
        if (errs === 0) throw new Error('E ' + name)
        const w = await r.wrap(later(name + '2'))
        say('after2', name, w)
        return v
      }
      if (kind < 6) return (...a) => core(a)
      if (kind === 6)
        return (...a) => {
          say('sync', name, a, d1())
          if (errs < 2 && d1() === 2) throw new Error('S ' + name)
          if (listen === 0) r.abortVar.subscribe((e) => say('aborted', name, e))
          return d2()
        }
      if (kind === 7)
        return (...a) => {
          say('mixed', name, a)
          return d1() ? core(a) : d2()
        }
      return (...a) => {
        say('thrower', name)
        if (d1() === 1) throw new Error('T ' + name)
        return core(a)
      }
    }
    const saved = [],
      subs = []
    for (let i = 0; i < 2 + rnd(3); i++) {
      const r = R(),
        k = rnd(4),
        st = pick(process.env.ALL_STRATEGIES === '1' ? strat : ['last-in-win']),
        name = `t${i}`
      let t = r.computed(body(name, 0), name)
      t =
        k === 0
          ? t.extend(r.withAsyncData({ status: true }))
          : k === 1
            ? t.extend(r.withAbort(st))
            : k === 2
              ? t.extend(r.withAbort(st), r.withAsync())
              : t.extend(r.withAsyncData({ initState: 'i' }))
      targets.push(t)
      if (t.data) nodes.push(t.data)
    }
    for (let i = 0; i < 2 + rnd(2); i++) {
      const r = R(),
        k = rnd(5),
        st = pick(strat),
        name = `x${i}`
      let t = r.action(body(name, 0), name)
      t =
        k === 0
          ? t.extend(r.withAsync())
          : k === 1
            ? t.extend(r.withAbort(st))
            : k === 2
              ? t.extend(r.withAbort(st), r.withAsync())
              : k === 3
                ? t.extend(r.withCallHook((p, a) => say('hook', name, p, a)))
                : t.extend(r.withAsyncData({ initState: 0 }))
      actions.push(t)
    }
    let en = 0
    const step = () => {
      const r = R(),
        i = rnd(3),
        v = rnd(4),
        t = pick(targets),
        x = pick(actions)
      switch (rnd(18)) {
        case 0:
        case 1:
        case 2:
          return attempt(`set ${i} ${v}`, () => atoms[i].set(v))
        case 3:
          return attempt('read ' + t.name, t)
        case 4: {
          const id = subs.length,
            withErr = rnd(2)
          return attempt('sub ' + t.name, () => {
            subs.push(
              t.subscribe(
                (s) => say('notify', id, s),
                withErr ? (e) => say('suberr', id, e) : undefined,
              ),
            )
          })
        }
        case 5:
        case 6:
          return attempt(
            'unsub',
            () => subs.length && subs.splice(rnd(subs.length), 1)[0](),
          )
        case 7:
        case 8: {
          const args = Array.from({ length: rnd(5) }, () => rnd(9))
          return attempt('call ' + x.name, () => x(...args))
        }
        case 9:
          return attempt('abort ' + t.name, () =>
            t.abort?.(rnd(2) ? 'why' : undefined),
          )
        case 10:
          return attempt('abort ' + x.name, () => x.abort?.('whyx'))
        case 11:
        case 12:
        case 13: {
          if (!pend.length) return
          const p = pend.splice(rnd(pend.length), 1)[0]
          say('settle', p.tag)
          return rnd(5)
            ? p.res(v)
            : p.rej(rnd(4) ? new Error('R ' + p.tag) : r.toAbortError('ra'))
        }
        case 14: {
          const name = `e${en++}`
          return attempt('effect', () => {
            const e = r.effect(body(name, 0), name)
            if (e.abort && rnd(3) === 0) targets.push(e)
            subs.push(e.unsubscribe)
          })
        }
        case 15:
          if (saved.length) {
            const [n, f] = pick(saved)
            return attempt('saved ' + n, () => f(v))
          }
          return
        case 16:
          if (rnd(6) === 0)
            return attempt('reset', () => void r.context.reset())
          return attempt('notify', r.notify)
        default: {
          return attempt('cr', () =>
            r.abortVar.createAndRun(() => {
              const g = r.wrap(() => 1)
              r.abortVar.get()?.abort('cr')
              return g()
            }),
          )
        }
      }
    }
    const ctxs = []
    const dump = () => {
      const st = Rs[0].context().state.store
      for (const n of [...nodes, ...targets, ...actions]) {
        const f = st.get(n)
        if (f)
          say('store', n.name, f.state, f.error, f.pubs.length, f.subs.length)
      }
      for (const n of [...nodes, ...targets, ...actions]) {
        const f = Rs[0]._read(n)
        if (f)
          say(
            'frame',
            n.name,
            f.state,
            f.error,
            f.pubs.slice(1).map((p) => p.atom.name),
            f.subs.map((x) => (x.__reatom ? x.name : 'L')),
            !!f['var#abort'],
            f['var#abort']?.signal.aborted,
          )
      }
      say('stack', Rs[0].STACK.length)
    }
    for (let i = 0; i < 40; i++) {
      if (late && i === 15) {
        Rs.push(late())
        const r = R()
        const n = r.computed(() => atoms[0]() + atoms[1](), 'lateC')
        nodes.push(n)
        subs.push(n.subscribe((v) => say('lateC', v)))
        const p2 = r.computed(() => par() + n(), 'lateD')
        nodes.push(p2)
      }
      if (rnd(12) === 0)
        attempt('start', () =>
          R().context.start(() => {
            ctxs.push(R().top())
            for (let j = 5; j--;) step()
            R().notify()
            dump()
          }),
        )
      if (ctxs.length && rnd(4) === 0) {
        const f = pick(ctxs)
        attempt('inctx', () =>
          f.run(() => {
            step()
            step()
            if (rnd(2)) R().notify()
            if (rnd(3) === 0) dump()
          }),
        )
      }
      step()
      const w = rnd(5)
      if (w === 0) await new Promise((r) => setImmediate(r))
      else if (w < 3) for (let j = rnd(8); j--;) await null
      if (i % 8 === 7) dump()
    }
    await new Promise((r) => setImmediate(r))
    for (const p of pend.splice(0)) p.res('end')
    await new Promise((r) => setImmediate(r))
    for (const u of subs.splice(0)) attempt('unsub', u)
    await new Promise((r) => setImmediate(r))
    await new Promise((r) => setImmediate(r))
    dump()
  }
  const go = async (kinds, seed) => {
    out = []
    delete globalThis.__REATOM
    const isLate = mode.startsWith('late')
    const load = (kind) => {
      try {
        return mk[kind]()
      } catch (error) {
        realLog('Kernel initialization failed', { seed, kind }, error)
        process.exit(1)
      }
    }
    const Rs = [...(isLate ? kinds[0] : kinds)].map(load)
    try {
      await program(Rs, seed, isLate && (() => load(kinds[1])))
    } catch (e) {
      out.push('CRASH ' + strip(e?.stack))
    }
    await new Promise((r) => setTimeout(r, 0))
    const mine = out
    out = []
    return mine
  }
  let bad = 0,
    lines = 0,
    crash = 0

  for (let seed = first; seed < first + count; seed++) {
    check(seed)
    const a = await go(plan[0], seed),
      b = await go(plan[1], seed)
    lines += a.length
    if (a.some((l) => l.startsWith('CRASH'))) crash++
    let at = a.findIndex((l, i) => l !== b[i])
    if (at < 0) {
      if (a.length === b.length) continue
      at = a.length
    }
    if (++bad <= 4)
      realLog(
        `\nseed ${seed} line ${at}\n` +
          a
            .slice(Math.max(0, at - 8), at)
            .map((l) => '    ' + l.slice(0, 200))
            .join('\n') +
          `\n  - ${a[at]?.slice(0, 300)}\n  + ${b[at]?.slice(0, 300)}`,
      )
  }
  realLog(
    `FUZZ ${bad ? 'FAIL' : 'OK'}: ${bad}/${count} differ (async, ${mode}), ${lines} trace lines, ${crash} baseline crashes`,
  )
  process.exitCode = bad ? 1 : 0
})
