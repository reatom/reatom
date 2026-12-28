import { compareD157 } from '../embedded.js'
import { example } from '../revisit.js'

const close = (during, fails) => ({ atom, computed, notify }) => {
  const count = atom(0)
  const source = fails ? computed(() => {
    if (count()) throw Error('offline')
    return 0
  }) : count
  let late = 0, delivered = 0
  const keep = source.subscribe(live, live)
  const stop = source.subscribe(removed, removed)
  function live(value) {
    if (value) {
      delivered++
      if (during) stop()
    }
  }
  function removed(value) {
    if (value) late++
  }
  count.set(1)
  if (!during) stop()
  notify()
  keep()
  return { value: 'Closed panel ' + late + ' · open panel ' + delivered, ok: late === 0 && delivered === 1 }
}

export default {
  title: 'Does a closed panel still save changes?',
  summary: 'Change the value and close one panel before delivery. Only the open panel should get the update.',
  artifact: 'https://github.com/reatom/reatom/pull/1447/artifacts/1',
  builds: compareD157(
    't3/kernel-deliver-each-action-call-once',
    '92d60ee1b534d71b6849db3d4151c78ccc3336f4',
    'e54b78b33310131f7020837694c1cfc7b4bb93c14574ed4b29fa99f369a7db67',
  ),
  ...example('Change and close', 'Two panels are open', close(false)),
  scenarios: [
    { name: 'Close before delivery', check: close(false) },
    { name: 'Close during delivery', check: close(true) },
    { name: 'Close during error delivery', check: close(true, true) },
    {
      name: 'Unsubscribe on the first action in a batch',
      check({ action, notify }) {
        const save = action((n) => n)
        const seen = []
        const stop = save.subscribe((n) => { seen.push(n); stop() })
        save(1)
        save(2)
        notify()
        return { value: 'Received ' + seen.join(', '), ok: seen.join() === '1' }
      },
    },
  ],
}
