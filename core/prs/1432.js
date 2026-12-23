import { v1001 } from '../builds.js'
import { kernelScenarios } from '../kernel-scenarios.js'

export default {
  title: 'Faster reads of computeds without subscribers',
  summary:
    'This pull request is stacked on #1426, so the page shows both bases. Look at the computed without subscribers. Plain atom reads get faster in #1426 and do not change here.',
  state:
    'Outdated: this version was wrong and is withdrawn. It could lose an update. The pull request now only makes subscribe cheaper, and its description has commands to measure that.',
  artifact: 'https://github.com/reatom/reatom/pull/1432/artifacts/1',
  builds: [
    { label: 'v1001', ...v1001['60f81eab'] },
    {
      label: '#1426',
      branch: 'perf/core-aot',
      commit: '0ad69bbb390909a90a96f20319726665ef96113e',
      packages: { '@reatom/core': 'c444a1b513a30a0818a4d904bc120353728cdda6c9096e73b7e352eb6178abbc' },
    },
    {
      label: 'This PR',
      branch: 'perf/core-kernel-climb',
      commit: 'aba777cc2143cbc7e2f3f0ba8ee4ddcf474f5eee',
      packages: { '@reatom/core': '01781657ec91b667a6f52b6202d3f8ecc7d8a2babc63bacdb4d930c028d347f2' },
    },
  ],
  scenarios: kernelScenarios,
}
