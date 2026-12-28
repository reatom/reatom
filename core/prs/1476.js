import { compareD157 } from '../embedded.js'
import { example, tick } from '../revisit.js'
import { late, banner, errorFirst, overlappingRetries } from '../cache-scenarios.js'

export default {
  title: 'Does a late refresh replace the page you opened?',
  summary: 'Open B, return to cached A and go back to B. The last reply belongs to A. B should keep its text and ready status. If a background poll and Refresh both retry the same list, the view can still show old data.',
  artifact: 'https://github.com/reatom/reatom/pull/1476/artifacts/1',
  builds: compareD157(
    'fix/computed-late-refresh',
    'a9139cfbe22db35689700419ca4a9722c44546f1',
    '99abf5435162dcaed7bd9603d6f5334ca16ad3ccc488d9e2ffda942a6c1a6b05',
  ),
  ...example('Return to B and finish A', 'Page A', late()),
  scenarios: [
    { ...overlappingRetries, group: { area: 'Regression · two retries', expanded: true } },
    { name: 'A returns its text after B opens', check: late() },
    { name: 'A fails after B opens', check: late(true) },
    { name: 'The client wraps the late reply', check: late(false, true) },
    { name: 'The client wraps the late failure', check: late(true, true) },
    { name: 'Read the error banner before the list', check: errorFirst },
    { name: 'Open A, B and A. Show the failure of A, then clear it on C.', check: banner },
    {
      group: { area: 'Known limit of #1476', expanded: true },
      name: 'Return to cached A without a subscriber. Show the refresh indicator.',
      async check({ atom, computed, withAsyncData, withCache }) {
        const gate = Promise.withResolvers()
        const id = atom('A')
        let calls = 0
        const page = computed(() => {
          const key = id()
          return ++calls > 2 ? gate.promise : Promise.resolve(key)
        })
          .extend(withAsyncData({ status: true }), withCache({ swr: true }))
        await page()
        id.set('B')
        await page()
        id.set('A')
        page().catch(() => {})
        await tick()
        const visible = page.status().isSWR
        gate.resolve('new A')
        await tick()
        return { value: visible ? 'Visible' : 'Hidden', ok: calls === 3 && visible, text: calls + ' requests' }
      },
    },
  ],
  notes: [
    'The poll and Refresh both call retry() with swr: true, ignoreAbort: false and withSuspense(). The request uses wrap(). The list starts at “old”. On #1441 (89409e72), all three reads also return “new2”, as on v1001.',
    'This build includes #1468. Code that switches pages during delivery of the reply can still show the old page.',
  ],
}
