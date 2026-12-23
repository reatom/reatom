import { v1001 } from '../builds.js'

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Two drafts are hidden at once. The server deletes A and refuses B. */
function app({ action, atom, sleep, withAsync, withRollback, withTransaction, wrap }, ms) {
  const a = atom('visible', 'draftA').extend(withRollback())
  const b = atom('visible', 'draftB').extend(withRollback())
  const hide = action(async (draft, duration, fails) => {
    draft.set('hidden') // optimistic
    await wrap(sleep(duration))
    if (fails) throw new Error('not deleted')
    hide.stop() // success, as in the docs
  }, 'hide').extend(withAsync(), withTransaction())
  const hideA = () => hide(a, ms, false).catch(() => {})
  const hideB = () => hide(b, ms * 3, true).catch(() => {})
  return { a, b, hide, hideA, hideB }
}

const verdict = ({ a, b }, wantA, wantB) => {
  const ok = a() === wantA && b() === wantB
  return { value: `A ${a()}, B ${b()}`, ok, text: ok ? 'right' : `should be A ${wantA}, B ${wantB}` }
}

export default {
  title: 'A success that commits another request',
  summary:
    'Press “Hide both drafts”. The server deletes A and refuses B. “Before” keeps B hidden, although it still exists.',
  artifact: 'https://github.com/reatom/reatom/pull/1448/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/transaction-own-call',
      commit: '4adb9fa612343ebd22d8dacd93dae71161891eb1',
      packages: { '@reatom/core': 'ced751b085bae7c9d54e1f8592b40ac27d2be134c97aca463c5b5bb4986c3334' },
    },
  ],
  demoOrder: ['Hide both drafts'],
  demo(core, _, root) {
    const model = app(core, 250)
    let server = 'Nothing is sent yet'
    const show = () => {
      root.textContent = `Draft A: ${model.a()}, draft B: ${model.b()}. ${server}`
    }
    const stops = [model.a.subscribe(show), model.b.subscribe(show)]
    return {
      steps: {
        'Hide both drafts': async () => {
          server = 'Waiting for the server…'
          const requests = [model.hideA(), model.hideB()]
          show()
          await Promise.all(requests)
          server = 'The server deleted A and refused B.'
          show()
        },
      },
      stop: () => stops.forEach((stop) => stop()),
    }
  },
  scenarios: [
    {
      name: 'A succeeds, then B fails',
      async check(core) {
        const model = app(core, 5)
        model.hideA()
        model.hideB()
        await pause(60)
        return verdict(model, 'hidden', 'visible')
      },
    },
    {
      name: 'Only B, which fails',
      async check(core) {
        const model = app(core, 5)
        model.hideB()
        await pause(60)
        return verdict(model, 'visible', 'visible')
      },
    },
    {
      name: 'Undo from outside reaches the latest call',
      async check(core) {
        const model = app(core, 5)
        model.hideA()
        model.hideB()
        model.hide.rollback()
        const result = verdict(model, 'hidden', 'visible')
        await pause(60)
        return result
      },
    },
  ],
}
