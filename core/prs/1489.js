import { compareD157 } from '../embedded.js'
import { tick } from '../revisit.js'
import { draw } from '../demo.js'

/** A page of a user. `answer(id)` ends the request for this user. */
function profile({ atom, computed, suspense }) {
  const requests = {}
  const id = atom(1, 'id')
  const user = computed(
    () =>
      new Promise((resolve, reject) => (requests[id()] = { resolve, reject })),
    'user',
  )
  const page = computed(() => {
    try {
      return `Page of user ${id()}: ${suspense(user)}`
    } catch (error) {
      return error instanceof Promise
        ? `Page of user ${id()}: loading`
        : `Error: ${error.message}`
    }
  }, 'page')
  return { requests, id, page }
}

const check =
  ({ isOpen, fails }) =>
  async (core) => {
    const { requests, id, page } = profile(core)
    const off = isOpen ? page.subscribe(() => {}) : () => {}
    page()
    id.set(2)
    page()
    if (fails) requests[1].reject(new Error('user 1 not found'))
    else requests[1].resolve('Ann, user 1')
    await tick()
    const value = page()
    off()
    const ok = value === 'Page of user 2: loading'
    return {
      value,
      ok,
      text: ok ? 'right' : `the ${fails ? 'error' : 'answer'} for user 1 is on the page of user 2`,
    }
  }

/** The usual case: only the answer for user 2 comes. */
const checkNewAnswer = async (core) => {
  const { requests, id, page } = profile(core)
  const off = page.subscribe(() => {})
  id.set(2)
  page()
  requests[2].resolve('Bob, user 2')
  await tick()
  const value = page()
  off()
  const ok = value === 'Page of user 2: Bob, user 2'
  return { value, ok, text: ok ? 'right' : 'should be Bob' }
}

/** Results of a search. The page wants to keep the old ones while the next ones load. */
function search({ atom, computed, withSuspense }) {
  const requests = {}
  const query = atom('cat', 'query')
  const results = computed(
    () =>
      new Promise(
        (resolve, reject) => (requests[query()] = { resolve, reject }),
      ),
    'results',
  ).extend(withSuspense({ preserve: true }))
  const page = computed(() => {
    try {
      return results.suspended()
    } catch (error) {
      return error instanceof Promise ? 'loading' : `Error: ${error.message}`
    }
  }, 'page')
  return { requests, query, page }
}

const checkSearch =
  ({ isOpen }) =>
  async (core) => {
    const { requests, query, page } = search(core)
    const off = isOpen ? page.subscribe(() => {}) : () => {}
    page()
    requests.cat.resolve('3 cats')
    await tick()
    page()
    query.set('dog')
    const value = page()
    off()
    const ok = value === '3 cats'
    return {
      value,
      ok,
      text: ok ? 'right' : 'the old results are gone, the page flickers',
    }
  }

export default {
  title: 'The page of user 2 shows user 1, and “preserve” does nothing',
  summary:
    'Press the buttons from left to right. 1: the user goes from user 1 to user 2, and the answer for user 1 comes after the switch. 2: a search with “preserve: true” must keep the old results while the next ones load.',
  artifact: 'https://github.com/reatom/reatom/pull/1489/artifacts/1',
  builds: compareD157(
    'fix/suspense-old-answer',
    '26858cbbe412873a793a17ebb8586c36e4bbdf23',
    '341df8fe967fa45b366a36a49a30c0d700a726e699a640b888e10a5f9fc2166c',
  ),
  demoHeight: '17rem',
  demoOrder: ['1: go to user 2', '1: answer for user 1', '2: answer for “cat”', '2: search “dog”'],
  demo(core, _, root) {
    root.replaceChildren()
    const users = draw(core, root, () => {
      const { requests, id, page } = profile(core)
      const off = page.subscribe(() => {})
      return {
        view: () => ({
          status: `1. Address: /users/${id()}`,
          isOk: !(id() === 2 && page().includes('Ann')),
          text: page(),
        }),
        steps: {
          '1: go to user 2': () => id.set(2),
          '1: answer for user 1': () => requests[1]?.resolve('Ann, user 1'),
          '1: answer for user 2': () => requests[2]?.resolve('Bob, user 2'),
        },
        stop: off,
      }
    })
    const results = draw(core, root, () => {
      const { requests, query, page } = search(core)
      const off = page.subscribe(() => {})
      let isShown = false
      return {
        view: () => ({
          status: `2. Search: ${query()}`,
          isOk: !isShown || page() !== 'loading',
          text: `Results: ${page()}`,
        }),
        steps: {
          '2: answer for “cat”'() {
            // An answer after the next search is an old one: there is nothing to keep.
            if (query() === 'cat') isShown = true
            requests.cat.resolve('3 cats')
          },
          '2: search “dog”': () => query.set('dog'),
          '2: answer for “dog”': () => requests.dog?.resolve('5 dogs'),
        },
        stop: off,
      }
    })
    return {
      steps: { ...users.steps, ...results.steps },
      stop() {
        users.stop()
        results.stop()
      },
    }
  },
  scenarios: [
    {
      name: 'The old answer comes after the switch',
      check: check({ isOpen: true }),
    },
    {
      name: 'The old request fails after the switch',
      check: check({ isOpen: true, fails: true }),
    },
    { name: 'The same without a subscriber', check: check({}) },
    { name: 'The answer for user 2 comes', check: checkNewAnswer },
    {
      name: '“preserve: true”: the old results stay while the next search loads',
      check: checkSearch({ isOpen: true }),
    },
    {
      name: 'Log out during a profile request (#1493)',
      async check(core) {
        const errors = []
        const report = (event) => {
          errors.push(event.reason.name)
          event.preventDefault()
        }
        addEventListener('unhandledrejection', report)
        try {
          core.context.start(() => {
            const { requests, page } = profile(core)
            page()
            core.context.reset()
            requests[1].resolve('Ann')
          })
          // Let the browser dispatch rejected promises after the microtask checkpoint.
          await tick()
          await tick()
          return { value: errors.join(', ') || 'No unhandled error', ok: !errors.length }
        } finally {
          removeEventListener('unhandledrejection', report)
        }
      },
    },
    {
      name: 'Retry the profile and close the page',
      group: { area: 'Known limit · ID after retry', expanded: true },
      async check({ atom, computed, retryComputed, isConnected, notify, suspense }) {
        const id = atom(1)
        const user = computed(() => Promise.resolve(id()))
        const page = computed(() => {
          try { return suspense(user) } catch { return 'loading' }
        })
        const off = page.subscribe()
        await tick()
        retryComputed(user)
        await tick()
        off()
        notify()
        const open = isConnected(id)
        return { value: open ? 'Still connected' : 'Closed', ok: !open }
      },
    },
  ],
  notes: ['After retryComputed and closing the profile, the user ID stays connected on v1001 (d157da45) and #1489 (26858cbb). Both #1517 (7b82aed8) and #1425 (6f38a4e3) disconnect the ID independently.'],
}
