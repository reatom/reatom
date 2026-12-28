import { compareD157 } from '../embedded.js'
import { oneAtATime } from '../telemetry.js'
import { example, tick } from '../revisit.js'

const requestPrice = (mode) => async ({ STACK, action, atom, clearStack, context, notify, take, wrap, withAbort }) => {
  const frames = STACK.slice()
  clearStack()
  try {
    const app = context.start()
    const request = Promise.withResolvers()
    const price = atom(request.promise), quantity = atom(3), account = atom('guest')
    let calls = 0, result = 'Waiting'
    app.run(() => {
      account.set('old')
      const run = action(async () => await wrap(take(price, (value) => {
        calls++
        if (mode === 'throw') throw Error('Invalid price')
        account.set('old')
        return value * quantity()
      }))).extend(withAbort())
      run().then((n) => { result = 'Total ' + n }, (e) => { result = e.name })
      notify()
      if (mode === 'logout') {
        context.reset()
        account.set('new')
      }
      if (mode === 'abort') run.abort()
    })
    if (mode === 'retry' || mode === 'reject') request.reject(Error('Offline'))
    else request.resolve(10)
    await tick()
    if (mode === 'retry') {
      app.run(() => price.set(Promise.resolve(10)))
      await tick()
    }
    if (mode === 'logout') {
      const current = app.run(account)
      return { value: result + ' · ' + current + ' account · ' + calls + ' map calls',
        ok: !calls && result === 'AbortError' && current === 'new' }
    }
    if (mode === 'abort') return { value: calls + ' late calls', ok: !calls }
    if (mode === 'reject' || mode === 'throw') return { value: result, ok: result !== 'Waiting' }
    return { value: result, ok: result === 'Total 30', text: 'expected 3 × 10 = 30' }
  } finally {
    STACK.splice(0, STACK.length, ...frames)
  }
}

const load = (mode) => (core) => oneAtATime(() => requestPrice(mode)(core))
const group = { area: 'Known limits of #1454', expanded: true }
export default {
  title: 'Does the cart get its total after clearStack()?',
  summary: 'The price arrives after the request starts. The map function in take reads the quantity from the app.',
  artifact: 'https://github.com/reatom/reatom/pull/1454/artifacts/1',
  builds: compareD157(
    't3/unwrapped-awaits-that-lose-the-context',
    '036b2449fa2926190876066e9fc5b9f5f66fcdb3',
    '9f4a8cc0cd31fb3491fe085a6b3f001a1695068dc73098f14c3b27baa272462e',
  ),
  ...example('Load the price', 'Three items · no price yet', load('normal')),
  scenarios: [
    { name: 'Read the quantity after the price arrives', check: load('normal') },
    { name: 'Log out before the reply. Keep the new account.', check: load('logout') },
    { name: 'Cancel the caller before the reply', check: load('abort') },
    { name: 'Retry after a failed request', check: load('retry') },
    { group, name: 'The request fails without a retry', check: load('reject') },
    { group, name: 'The map function throws without a retry', check: load('throw') },
  ],
  notes: ['Waiting means the promise has no result after delivery and all queued promise callbacks. No timeout decides the result.'],
}
