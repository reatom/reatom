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
      commit: '69e6aeafd646d5ab802289dd7bd36c7ab7079c31',
      packages: { '@reatom/core': '51ff2321ff9902fadbce2da27f5dbfd91282c17964c94917b8dde597bf320646' },
    },
  ],
  scenarios: kernelScenarios,
  notes: [
    'This page measures code that already ran many times. The first creation of a graph in cold code gets slower with this pull request: 14% in one benchmark. That result is in the third artifact of the pull request.',
  ],
}
