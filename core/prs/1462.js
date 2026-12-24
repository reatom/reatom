const areas = {
  Kernel: [1456, 1438, 1447, 1448, 1450, 1458, 1451],
  'Async calls and cache': [1452, 1473, 1441, 1468, 1476, 1475, 1454],
  'Rollback and suspense': [1488, 1489, 1490, 1493],
  'Lists, routes and search params': [1478, 1479, 1480],
  Forms: [1494, 1482, 1485, 1442, 1495, 1491],
  Persistence: [1436, 1483, 1498],
  '@reatom/jsx': [1484],
  'Solid, Lit and Preact': [1499, 1500],
  'Requests and timers': [1496, 1497],
  'Observable · three known limits': [1501],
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

function build(label, branch, commit, hashes) {
  const built = {}
  for (const [name, sha256] of Object.entries(hashes)) {
    const file = name === 'core' || name === 'jsx' ? 'index' : 'browser'
    built[`@reatom/${name}`] = { file: `packages/${name}/${commit}/${file}.js.gz`, sha256 }
  }
  return { label, branch, commit, packages: {}, built }
}

export default {
  title: '38 pull requests in one build',
  summary:
    'Open a group to see the checks. Each PR number links to its own preview. The Observable group shows three known limits of #1501. An immediate read can return the old value. Two increments in one tick can count as one. In a rare regression, a queued write replaces an outside change.',
  artifact: 'https://github.com/reatom/reatom/pull/1462/artifacts/1',
  reloadToRepeat: true,
  libs: ['@reatom/react'],
  builds: [
    build('Before', 'v1001', '9c358a144a2532f6cb6e10d5f80045bde9dfa246', {
      'core': '0b849957415c6eef6dc4608da03d4003d3f7eb9149bf51456bd10264fddc947c',
      'react': 'a72bf8c8f5cf04c967084db6709de17a8ac27c10e994815fa5e289eb720562c4',
      'jsx': '7b4eee70b738083f4a8273138272278bbd714cc447b1b442669ea76c37e811f3',
      'solid-js': '19875c5d4adf66d7ff2ac22a141d1ed40d6b3a8d783f97385028468969f6e242',
      'lit': '6c1686c4cf08faa06c2d37934259f64191e0edd2b845d3ae4e7d3f7536642ef9',
      'preact': '3ec9fda7546bbed589fa71894eafb86f5ccf2ca158dfa078cbcd2cfe2cf5c4fe',
    }),
    build('All together', 'explore/kernel-together', '7b87fe6fd4f61124d19f94b9667b9293d352d663', {
      'core': 'f85b563fedcb11cce791d879a98e6438c3b58f5a983cd172c0efa54c2d5ffd15',
      'react': 'a72bf8c8f5cf04c967084db6709de17a8ac27c10e994815fa5e289eb720562c4',
      'jsx': '3339f1f081ee7db7d7fc418c071c975b3799cb3a356e810aece7f80371393035',
      'solid-js': 'cd6b27fdaff5735d14e28eeca5733114137bcd81adcc2f6a4dbac3254b91c621',
      'lit': '77cf71b1235b477d67ed93035ac91acff862da616c0de804b263397f14fcb6ff',
      'preact': '811ee13f83d02310ffe856af6739c2dc433270d156cecadf25ed33a133fedc46',
    }),
  ],
  notes: [
    'This draft tests all 38 changes together. The page includes the builds of core and the adapters from both commits. Each uses the same build command and the locked dependencies. React 19.3.1, Solid 1.9.21, Lit 2.8.0 and Preact 10.29.8 run inside the page.',
    'The preview stops Solid after 20 reads per render step. The observable store answers only 20 calls. The page stops a frozen worker in #1475 after 1.5 seconds and limits repeated form checks to 50 or 60 calls.',
    'The failures in #1501 count as wrong. In the last row the store reports only outside changes. A change to 2 arrives before the queued write of 1 runs. Compare the store with the value the subscriber shows.',
    'The five speed comparisons are browser demonstrations. The measurements in the PR description apply to the earlier build 77bff8bf. The PR also lists failures outside these examples.',
    'The combined build excludes #1426, #1432, #1444, #1449, #1453, #1469, #1470, #1472 and #1492. The PR description explains the selection.',
  ],
  scenarios: pullRequests.flatMap(({ number, title, scenarios, libs }) =>
    scenarios.map((scenario) => ({ ...scenario, libs, group: { number, title, area: areaOf(number) } })),
  ),
}
