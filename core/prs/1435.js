import { v1001 } from '../builds.js'

/** Atoms and actions that exist on the target. A getter has not created its own yet. */
function created(target) {
  return Object.values(Object.getOwnPropertyDescriptors(target)).filter(
    ({ value }) => typeof value === 'function' && '__reatom' in value,
  ).length
}

const query = ({ action, withAsyncData }) =>
  action(async () => 1, 'query').extend(withAsyncData())
const helpers = (target) => created(target) + created(target.data)

export default {
  title: 'Async queries create their helpers on demand',
  summary:
    'Each helper holds about 1 kB. A page cannot measure the memory of one query in every browser, so this page counts the helpers. The table with the bytes is in the artifact.',
  artifact: 'https://github.com/reatom/reatom/pull/1435/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 't3/hill-climb-async-query-memory',
      commit: 'ac6b221cbc94db03f8e06b0b6ad6112745c1cbca',
      packages: {
        '@reatom/core': '54fda0d4f84e0c459eb5ed6577ac3c4b78fcd2529813c88253630eaf0354d104',
      },
    },
  ],
  scenarios: [
    { name: 'Helpers of a new query', check: (core) => ({ value: helpers(query(core)) }) },
    {
      name: 'The same after the first call',
      async check(core) {
        const target = query(core)
        await target()
        return { value: helpers(target) }
      },
    },
    {
      name: 'The same after a read of retry and params',
      check(core) {
        const target = query(core)
        void [target.retry, target.params]
        return { value: helpers(target) }
      },
    },
    {
      name: 'With a logger or telemetry registered: no gain',
      check(core) {
        const extension = (target) => target
        core.EXTENSIONS.push(extension)
        const target = query(core)
        core.EXTENSIONS.splice(core.EXTENSIONS.indexOf(extension), 1)
        return { value: helpers(target) }
      },
    },
    {
      name: 'Time to create a query',
      time: (core) => (n) => {
        for (let i = 0; i < n; i++) query(core)
      },
    },
  ],
  notes: [
    'The first four rows count the helper atoms and actions that exist on a withAsyncData() query and on its data. If a global extension exists, such as a logger, the query creates all helpers immediately, and there is no gain.',
  ],
}
