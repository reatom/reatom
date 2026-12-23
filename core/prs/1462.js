import { v1001, withReact } from '../builds.js'

// The timed scenarios come first: a second context, which the logout of #1450 starts,
// switches off a fast path of the kernel for the rest of the page.
const numbers = [1444, 1456, 1438, 1441, 1447, 1448, 1449, 1450, 1452, 1453, 1458, 1451]
const pullRequests = await Promise.all(
  numbers.map(async (number) => ({
    number,
    ...(await import(`./${number}.js`)).default,
  })),
)

export default {
  title: 'The kernel fixes together in one build',
  summary:
    'This draft shows that 12 pull requests work together, and it is not for a merge. The page runs all their scenarios against one build. Each pull request has its own page with an explanation.',
  state:
    'This build has the old version of #1441. After a failed refresh and two retries at once, the status is rejected without an error. A new build follows.',
  builds: [
    { label: 'Before', ...withReact(v1001['4d324083']) },
    {
      label: 'All together',
      branch: 'explore/kernel-together',
      commit: '0637a73eb414248a65180550aeef84d4712605ce',
      packages: {
        '@reatom/core': '9f2bb01fdbef172baee807b012689d37483782829f52fbd59eef438f38a1a215',
        '@reatom/react': 'f0624174ba04cfcd972c687bf028e7e7a81d23c46e530e46649b488278f35996',
      },
    },
  ],
  notes: [
    'Atoms, queries and forms are created more slowly in a long loop. This cost comes from #1456, and its page explains it.',
    '#1426 and #1432 are not part of this build, because they do not fit into the size limit together with the others.',
  ],
  scenarios: pullRequests.flatMap(({ number, title, scenarios }) =>
    scenarios.map((scenario) => ({ ...scenario, group: { number, title } })),
  ),
}
