import vm from 'node:vm'
const A = await import('../dist/index.js'),
  B = await import('../dist/index.js?second-copy')
const t = async (n, f) => {
  try {
    console.log(n, JSON.stringify(await A.context.start(f)))
  } catch (e) {
    console.log(n, 'THROW', e instanceof Error ? e.message : String(e))
  }
}
console.log(
  'different copies',
  A.atom !== B.atom,
  'shared context',
  A.context === B.context,
)
const tick = () => new Promise((r) => setTimeout(r, 10))
for (const [n, X, Y] of [
  ['A atom, A ext', A, A],
  ['A atom, B ext', A, B],
]) {
  await t(`${n}: computed of the other copy`, () => {
    const a = X.atom(1, 'a')
    const c = Y.computed(() => a() + 1, 'c')
    a.set(5)
    return c()
  })
  await t(`${n}: withInit`, () =>
    X.atom(1, 'a').extend(Y.withInit((s) => s + 1))(),
  )
  await t(`${n}: withField`, () => {
    const f = X.atom('x', 'f').extend(Y.withField())
    const i = f.initState()
    f.set('y')
    return [i, f(), f.initState(), f.focus().dirty]
  })
  await t(`${n}: withSuspenseInit`, async () => {
    const s = X.atom(null, 's').extend(Y.withSuspenseInit(async () => 7))
    try {
      s()
    } catch {}
    await A.wrap(tick())
    return s()
  })
  await t(`${n}: withAbort`, async () => {
    const c = X.action(async () => {
      await Y.wrap(tick())
      return 1
    }, 'c').extend(Y.withAbort())
    const p = c().then(
      () => 'done',
      (e) => (Y.isAbort(e) && X.isAbort(e) ? 'aborted' : 'other'),
    )
    c().catch(() => {})
    return p
  })
  await t(`${n}: abortVar controller`, () => {
    const c = X.action(() => {
      X.abortVar.set(new Y.ReatomAbortController('x'))
      return X.abortVar.get()?.name
    }, 'c')
    return c()
  })
}
const foreign = vm.runInNewContext('(async (v) => v)')
for (const [n, make] of [
  ['same realm promise', async (v) => v],
  ['other realm promise', foreign],
]) {
  await t(`${n}: withAsyncData`, async () => {
    const c = A.action((v) => make(v), 'load').extend(
      A.withAsyncData({ initState: 0 }),
    )
    await A.wrap(Promise.resolve(c(7)))
    await A.wrap(tick())
    return { data: c.data(), ready: c.ready() }
  })
  await t(`${n}: withSuspense`, async () => {
    const c = A.computed(() => make(7), 'r').extend(A.withSuspense())
    try {
      const v = c.suspended()
      return ['no suspend', typeof v]
    } catch (p) {
      await A.wrap(tick())
      return c.suspended()
    }
  })
}
