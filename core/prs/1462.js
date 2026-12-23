import { v1001, withReact } from '../builds.js'

// The timed scenarios come first: a second context, which the logout of #1450 starts,
// switches off a fast path of the kernel for the rest of the page. #1463 comes last: its
// logger stays connected and would change the scenarios after it.
const numbers = [
  1444, 1456, 1438, 1447, 1448, 1449, 1450, 1458, 1451, 1452, 1473, 1441, 1468, 1476, 1453,
  1475, 1460, 1463,
]
const pullRequests = await Promise.all(
  numbers.map(async (number) => ({
    number,
    ...(await import(`./${number}.js`)).default,
  })),
)

export default {
  title: 'The kernel and async fixes together in one build',
  summary:
    'This draft shows that 18 pull requests work together, and it is not for a merge. The page runs all their scenarios against one build. Each pull request has its own page with an explanation.',
  artifact: 'https://github.com/reatom/reatom/pull/1462/artifacts/1',
  reloadToRepeat: true,
  builds: [
    { label: 'Before', ...withReact(v1001['4d324083']) },
    {
      label: 'All together',
      branch: 'explore/kernel-together',
      commit: 'b404251936d6fa697556529b3334cb47feef0cd3',
      packages: {
        '@reatom/core': '2816b2bd9bae4d7b1a63e1d2c07f8b883ec4fa3593ac110e18f9759b2a8df7bd',
        '@reatom/react': 'f0624174ba04cfcd972c687bf028e7e7a81d23c46e530e46649b488278f35996',
      },
    },
  ],
  notes: [
    'The scenarios of #1475 can freeze a page. They run in workers, and the page stops a frozen worker on purpose after 1.5 seconds.',
    'Not on this page: a small graph that updates very often is slower in this build. The benchmarks took about 8% to 17% longer. The numbers are in the artifact.',
    'Atoms, queries and forms are created more slowly in a long loop. This cost comes from #1456, and its page explains it.',
    '#1426 and #1432 are not part of this build, because they do not fit into the size limit together with the others.',
  ],
  scenarios: pullRequests.flatMap(({ number, title, scenarios }) =>
    scenarios.map((scenario) => ({ ...scenario, group: { number, title } })),
  ),
}
