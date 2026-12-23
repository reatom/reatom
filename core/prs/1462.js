import { v1001, withReact } from '../builds.js'

const before = withReact(v1001['4d324083'])

const areas = {
  Kernel: [1456, 1438, 1447, 1448, 1450, 1458, 1451],
  'Async calls and cache': [1452, 1473, 1441, 1468, 1476, 1475, 1454],
  'Rollback and suspense': [1488, 1489, 1490, 1493],
  'Lists, routes and search params': [1478, 1479, 1480],
  Forms: [1494, 1482, 1485, 1442, 1495, 1491],
  Persistence: [1436, 1483],
  '@reatom/jsx': [1484],
  Others: [1460, 1463],
}
// The scenarios run in this order. The timed ones of #1456 come first: a second context,
// which the logout of #1450 starts, switches off a fast path of the kernel for the rest
// of the page. Two come last: #1454 resets the default context, and the logger of #1463
// stays connected and would change the scenarios after it.
const last = [1454, 1463]
const numbers = [...Object.values(areas).flat().filter((number) => !last.includes(number)), ...last]
const areaOf = (number) => Object.keys(areas).find((area) => areas[area].includes(number))
const pullRequests = await Promise.all(
  numbers.map(async (number) => ({
    number,
    ...(await import(`./${number}.js`)).default,
  })),
)

export default {
  title: '32 fixes together in one build',
  summary:
    'This draft shows that 32 pull requests work together, and it is not for a merge. The page runs all their scenarios against one build. Open a group to see them. Each pull request has its own page with an explanation.',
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
      commit: '77bff8bfdb069f9cb25604ad0886cabf02e3aea7',
      packages: {
        '@reatom/core': '47cf129c5e635f3bf61470fc29110f45d7d300d8aa0f8229bf3b8f3390ea9b93',
        '@reatom/react': 'f0624174ba04cfcd972c687bf028e7e7a81d23c46e530e46649b488278f35996',
        '@reatom/jsx': '3339f1f081ee7db7d7fc418c071c975b3799cb3a356e810aece7f80371393035',
      },
    },
  ],
  notes: [
    'The scenarios of #1475 can freeze a page. They run in workers, and the page stops a frozen worker on purpose after 1.5 seconds. The form checks that repeat without an end stop after 50 or 60 times.',
    'Atoms, queries and forms are created more slowly in a long loop. This cost comes from #1456, and its page explains it.',
    'Not on this page: the known failures of this build. The text of the pull request lists them.',
    'Not on this page: the measured cost in speed. Updates of a small graph have no measurable cost. The creation of a small graph without names takes about 32% longer (#1456), a call of a subscribed action 12% longer (#1451), and one submit of a form with 50 fields 48% longer, about 40 µs (#1485). An update of many named atoms takes about 16% less time. The table is in the text of the pull request.',
    'Not part of this build: #1444, #1449, #1453, #1492, #1426 and #1432. The text of the pull request says why.',
  ],
  scenarios: pullRequests.flatMap(({ number, title, scenarios }) =>
    scenarios.map((scenario) => ({ ...scenario, group: { number, title, area: areaOf(number) } })),
  ),
}
