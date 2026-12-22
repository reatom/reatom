import { v1001 } from '../builds.js'

const query = ({ action, withAsyncData }) =>
  action(async () => 1, 'query').extend(withAsyncData())

/**
 * Counts the atoms and actions that `run` creates. Both builds define the `name` of
 * each new one exactly once, and nothing else in this frame does that meanwhile.
 */
async function created(run) {
  const { defineProperty } = Object
  let count = 0
  Object.defineProperty = (target, key, descriptor) => {
    if (key === 'name' && typeof target === 'function') count++
    return defineProperty(target, key, descriptor)
  }
  try {
    await run()
  } finally {
    Object.defineProperty = defineProperty
  }
  return { value: count }
}

export default {
  title: 'Async queries create their helpers on demand',
  summary:
    'Each helper holds about 1 kB. A page cannot measure the memory of one query in every browser, so this page counts the atoms and actions. The table with the bytes is in the artifact.',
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
    { name: 'Create a query', check: (core) => created(() => query(core)) },
    { name: 'Create a query and call it once', check: (core) => created(() => query(core)()) },
    {
      name: 'Create a query and read retry and params',
      check: (core) =>
        created(() => {
          const { retry, params } = query(core)
          return void [retry, params]
        }),
    },
    {
      name: 'Create a query with a global extension registered: no gain',
      check: (core) =>
        created(() => {
          const extension = (target) => target
          core.EXTENSIONS.push(extension)
          try {
            query(core)
          } finally {
            core.EXTENSIONS.splice(core.EXTENSIONS.indexOf(extension), 1)
          }
        }),
    },
    {
      name: 'Time to create a query',
      time: (core) => (n) => {
        for (let i = 0; i < n; i++) query(core)
      },
    },
  ],
  notes: [
    'The first four rows count all atoms and actions of one withAsyncData() query, with the query and its data. A logger and telemetry are global extensions. If one is registered, the query creates all helpers immediately, and there is no gain. The page registers an empty extension.',
  ],
}
