import { compareD157 } from '../embedded.js'
import { example, tick } from '../revisit.js'

const drafts = (mode) => async ({ action, atom, withAsync, withRollback, withTransaction, wrap }) => {
  const a = atom('visible').extend(withRollback())
  const b = atom('visible').extend(withRollback())
  const hide = action(async (draft, request) => {
    draft.set('hidden')
    await wrap(request)
    hide.stop()
  }).extend(withAsync(), withTransaction())
  const first = Promise.withResolvers(), second = Promise.withResolvers()
  const one = mode === 'single' ? null : hide(a, first.promise)
  const two = hide(b, second.promise).catch(() => {})
  if (mode === 'outside') hide.rollback()
  const restored = b()
  first.resolve()
  await one
  second.reject(Error('Offline'))
  await two
  await tick()
  const visible = mode === 'outside' ? restored : b()
  return { value: 'A ' + a() + ' · B ' + visible,
    ok: a() === (mode === 'single' ? 'visible' : 'hidden') && visible === 'visible' }
}

export default {
  title: 'Does a failed deletion bring back the draft?',
  summary: 'Hide A and B. The server deletes A first, then refuses B. Only B should come back. This build includes #1488.',
  artifact: 'https://github.com/reatom/reatom/pull/1448/artifacts/1',
  builds: compareD157(
    'fix/transaction-own-call',
    '3735fc36f9541a3cbd718faad2ebdecfd42b2a7f',
    '691fb8a94516625b508371ac69bfb2d0c8412b3c9ddd42d406f86a8015e10570',
  ),
  ...example('Hide both drafts', 'A visible · B visible', drafts('both')),
  scenarios: [
    { name: 'A succeeds, then B fails', check: drafts('both') },
    { name: 'Only B fails', check: drafts('single') },
    { name: 'Undo from outside targets B', check: drafts('outside') },
    {
      name: 'Write 1 and 2, then reject both in order',
      async check({ action, atom, withAsync, withRollback, withTransaction, wrap }) {
        const count = atom(0).extend(withRollback())
        const set = action(async (n, gate) => {
          count.set(n)
          await wrap(gate)
          if (n === 1) set.rollback()
          throw Error('Rejected')
        }).extend(withAsync(), withTransaction())
        const a = Promise.withResolvers(), b = Promise.withResolvers()
        const one = set(1, a.promise).catch(() => {})
        const two = set(2, b.promise).catch(() => {})
        a.resolve()
        await one
        const first = count()
        b.resolve()
        await two
        return { value: first + ' → ' + count(), ok: first === 2 && count() === 0, text: 'expected 2 → 0' }
      },
    },
    {
      name: 'Add milk and bread to one array. Only bread succeeds.',
      group: { area: 'Known limit · rollback restores whole values', expanded: true },
      async check({ action, atom, withAsync, withRollback, withTransaction, wrap }) {
        const list = atom([]).extend(withRollback())
        const add = action(async (item, gate) => {
          list.set((old) => [...old, item])
          await wrap(gate)
          add.stop()
        }).extend(withAsync(), withTransaction())
        const a = Promise.withResolvers(), b = Promise.withResolvers()
        const one = add('milk', a.promise).catch(() => {})
        const two = add('bread', b.promise)
        a.reject(Error('Offline'))
        await one
        b.resolve()
        await two
        return { value: list().join(', ') || 'Empty', ok: list().join() === 'bread', text: 'expected bread' }
      },
    },
  ],
}
