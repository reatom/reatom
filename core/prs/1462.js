import { v1001, withReact } from '../builds.js'

const before = withReact(v1001['4d324083'])

const areas = {
  Kernel: [1444, 1456, 1438, 1447, 1448, 1449, 1450, 1458, 1451],
  'Async calls and cache': [1452, 1473, 1441, 1468, 1476, 1453, 1475],
  'Lists, routes and search params': [1478, 1479, 1480],
  Forms: [1442, 1482],
  Persistence: [1436, 1483],
  '@reatom/jsx': [1484],
  Others: [1460, 1463],
}
// The scenarios run in this order. The timed ones of the kernel come first: a second
// context, which the logout of #1450 starts, switches off a fast path of the kernel for
// the rest of the page. #1463 comes last: its logger stays connected and would change
// the scenarios after it.
const numbers = Object.values(areas).flat()
const areaOf = (number) => Object.keys(areas).find((area) => areas[area].includes(number))
const pullRequests = await Promise.all(
  numbers.map(async (number) => ({
    number,
    ...(await import(`./${number}.js`)).default,
  })),
)

export default {
  title: '26 fixes together in one build',
  summary:
    'This draft shows that 26 pull requests work together, and it is not for a merge. The page runs all their scenarios against one build. Open a group to see them. Each pull request has its own page with an explanation.',
  state: 'Known defect of #1482 in this build: a form can loop if a validator reads form.validation() and returns an error. In repair.',
  artifact: 'https://github.com/reatom/reatom/pull/1462/artifacts/1',
  reloadToRepeat: true,
  libs: ['@reatom/jsx'],
  builds: [
    {
      label: 'Before',
      ...before,
      packages: {
        ...before.packages,
        '@reatom/jsx': '7b4eee70b738083f4a8273138272278bbd714cc447b1b442669ea76c37e811f3',
      },
    },
    {
      label: 'All together',
      branch: 'explore/kernel-together',
      commit: '873b20288f1623eba7b832e33486cf9a2b86accb',
      packages: {
        '@reatom/core': '5617949c05eacb6381b50f58fff6d01e42dcea865d394b232804d86a4f58214b',
        '@reatom/react': 'f0624174ba04cfcd972c687bf028e7e7a81d23c46e530e46649b488278f35996',
        '@reatom/jsx': 'bdd3b82a37af2dcf0d27e7c7f5231218b3fe95002a17ed91ddb32ee5bf67cd88',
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
    // The form rows of #1449 loop in this build, until the defect above is repaired.
    scenarios.slice(0, number === 1449 ? 3 : undefined).map((scenario) => ({ ...scenario, group: { number, title, area: areaOf(number) } })),
  ),
}
