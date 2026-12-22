import { v1001 } from '../builds.js'
import { kernelScenarios } from '../kernel-scenarios.js'

export default {
  title: 'Faster atom reads and updates',
  summary: 'Less time is better. Look first at the two atom reads.',
  artifact: 'https://github.com/reatom/reatom/pull/1426/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['60f81eab'] },
    {
      label: 'This PR',
      branch: 'perf/core-aot',
      commit: '0ad69bbb390909a90a96f20319726665ef96113e',
      packages: { '@reatom/core': 'c444a1b513a30a0818a4d904bc120353728cdda6c9096e73b7e352eb6178abbc' },
    },
  ],
  scenarios: kernelScenarios,
}
