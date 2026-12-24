#!/usr/bin/env node
/**
 * Builds a map of the open pull requests: which ones still merge into the base
 * branch, whether their own tests fail without them and pass with them, whether
 * the suites of the changed packages pass, what they cost in `raw atom` bytes,
 * and which pairs break each other.
 *
 * It only reads from GitHub. All work happens in a separate clone in `--out`.
 *
 *     node tools/pr-map.mjs --out /tmp/pr-map setup
 *     node tools/pr-map.mjs --out /tmp/pr-map check [--only 1377,1403]
 *     node tools/pr-map.mjs --out /tmp/pr-map merge [--only 1377,1403]
 *     node tools/pr-map.mjs --out /tmp/pr-map pairs [--only 1377] [1342-1448]
 *     node tools/pr-map.mjs --out /tmp/pr-map prove
 *     node tools/pr-map.mjs --out /tmp/pr-map together 1333 1342 1377
 *     node tools/pr-map.mjs --out /tmp/pr-map table > table.md
 *
 * `PR_MAP_RUN` is a prefix for the heavy commands (a queue, for example).
 *
 * WARNING: `check`, `pairs` and `prove` run the code of the pull requests. Read
 * their diffs first. Dependencies are installed without scripts.
 */
import { execFile, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join, resolve } from 'node:path'

/**
 * Small rebases, written down, so that a PR with a conflict can be tested too.
 * See `applyResolution` for the format.
 */
const RESOLUTIONS = {
  1185: {
    'packages/core/src/methods/deatomize.test.ts': { hunks: ['base'] },
    // the linked list moved
    'packages/core/src/methods/atomize.ts': {
      replace: Array(2).fill([
        "'../primitives/reatomLinkedList'",
        "'../primitives/linkedList'",
      ]),
    },
    'packages/core/src/methods/atomize.test.ts': {
      replace: [
        ["'../primitives/reatomLinkedList'", "'../primitives/linkedList'"],
      ],
    },
    'packages/core/src/methods/updateAtomized.test.ts': {
      replace: [
        ["'../primitives/reatomLinkedList'", "'../primitives/linkedList'"],
      ],
    },
    'packages/core/src/methods/updateAtomized.ts': {
      replace: [
        ["'../primitives/reatomLinkedList'", "'../primitives/linkedList'"],
      ],
    },
  },
  1297: {
    // v1001 batches wrapped handlers with `NotifyBridge`, so no `notify()`
    'packages/react/src/bindField.ts': {
      hunks: [
        `import type { FieldAtom, FieldElementRef, Rec } from '@reatom/core'
import { abortVar, memoKey, wrap } from '@reatom/core'
import type { ChangeEvent, FocusEvent, Ref } from 'react'
`,
        '      memo.options?.onChange?.(event)\n',
        '      memo.options?.onBlur?.(event)\n',
        '      memo.options?.onFocus?.(event)\n',
      ],
    },
  },
  1338: { 'packages/core/src/methods/abortVar.ts': { hunks: ['both'] } },
  1351: {
    'packages/react/src/reatomComponent.ts': {
      hunks: [
        `      const [, rerender] = React.useState(0)

      const initAction = React.useMemo(
        () => action(init, \`\${Component.name}._init\`).extend(withAbort()),
        [],
      )

`,
        '      if (!box.instance) {\n',
        `        return () => instance.controller.abort('unmount')
      }, [box, instance])
`,
      ],
    },
  },
  1352: {
    'packages/core/src/core/atom.ts': {
      hunks: ['base'],
      replace: [['        unlink(this,', '        _unlink(this,']],
    },
  },
  1356: {
    'packages/core/src/core/atom.reset.test.ts': {
      hunks: [
        `import { catalog } from 'test'

import { withConnectHook } from '../extensions'
import { wrap } from '../methods'
import { type AbortError, isAbort, sleep } from '../utils'
import { action } from './action'
import { atom, clearStack, computed, context } from './atom'
`,
      ],
    },
  },
  1360: {
    'packages/core/src/reatomAbstractRender.ts': {
      hunks: [
        `    let mount = bind((rerender: undefined | (() => void)) => {
      let aborted = abortSubscription?.controller.signal.aborted
`,
      ],
      replace: [
        [
          'if (aborted) rerender(_read(_render)!.state)',
          'if (aborted) rerender?.()',
        ],
      ],
    },
  },
  1314: {
    'packages/react/src/reatomComponent.ts': {
      hunks: [
        'pr',
        '          render(props: Rec) {\n            _wrapVar.set(withNotify)\n',
        (ours, theirs) =>
          theirs
            .replace('recreate]', 'rerender]')
            .replace(' || box.instance.controller.signal.aborted', ''),
        `    useEffect(() => {
      if (instance.controller.signal.aborted) {
        box.instance = null
        rerender((s) => s + 1)
        return
      }
      return () => instance.abort()
    }, [box, instance])
`,
      ],
    },
    'packages/react/src/reatomComponent.test.tsx': { hunks: ['base'] },
    'pnpm-lock.yaml': { hunks: Array(99).fill('base') },
  },
  1366: {
    'packages/core/src/reatomAbstractRender.ts': {
      hunks: ['both'],
      replace: [
        [
          'if (aborted) rerender(_read(_render)!.state)',
          'if (aborted) session.rerender?.()',
        ],
      ],
    },
  },
  1410: {
    // v1001 removes the listener already, the listener options are still new
    'packages/core/src/web/onEvent.ts': {
      hunks: ['base'],
      replace: [
        [
          `  // Removed by hand: \`abortSubscription.controller\` can be the frame's own
  // controller, and aborting it to drop one listener would abort the frame.
  let unsubscribe = () => {
    abortSubscription.unsubscribe()
    target.removeEventListener(type, listener, options)
  }

  options?.signal?.addEventListener('abort', unsubscribe, {
    signal: abortSubscription.listenerController.signal,
  })

`,
          '',
        ],
      ],
    },
    'packages/core/src/web/index.test.ts': {
      hunks: [
        (ours, theirs) => `${ours}})\n\n${theirs.replace(/\}\)\n$/, '')}`,
      ],
    },
  },
  1414: {
    'packages/core/src/extensions/withAbort.ts': {
      hunks: [
        (ours, theirs) =>
          theirs.replace(
            '{ _getPrevFrame }',
            '{ _getPrevFrame, onAbortSubscriptionChange }',
          ),
        'base',
      ],
    },
    'packages/core/src/methods/abortVar.ts': {
      hunks: [
        (ours, theirs) =>
          `${theirs}import { onAbortSubscriptionChange } from './context'\n`,
      ],
    },
    'packages/core/src/utils.test.ts': {
      hunks: [
        (ours, theirs) => theirs.replace('isSet,', 'isSet,\n  isShallowEqual,'),
        (ours, theirs) => `${ours}})\n\n${theirs}`,
      ],
    },
    'packages/core/src/utils.ts': {
      hunks: ['    isError(a) ||\n    isPromise(a)\n'],
    },
  },
  1396: {
    'packages/core/src/core/atom.ts': {
      hunks: ['base'],
      replace: [
        [
          '    linking: false,\n    onConnect',
          '    linking: false,\n    suspendableInit: false,\n    onConnect',
        ],
      ],
    },
  },
  1424: {
    'packages/core/src/primitives/linkedList/reatomLinkedList.ts': {
      hunks: ['base'],
    },
    'packages/core/src/primitives/linkedList/reatomListVirtual.ts': {
      hunks: ['base'],
    },
  },
}

/** The tests of one PR that another PR should make pass. */
const PROOFS = [
  { tests: 1434, on: 1424 },
  { tests: 1361, on: 1360 },
  { tests: 1361, on: 1366 },
  { tests: 1325, on: 1457 },
  { tests: 1325, on: 1442 },
  { tests: 1356, on: 1450 },
  { tests: 1367, on: 1445 },
  { tests: 1418, on: 1436 },
  { tests: 1419, on: 1448 },
  { tests: 1419, on: 1425 },
  { tests: 1420, on: 1443 },
  { tests: 1421, on: 1442 },
  { tests: 1423, on: 1441 },
  { tests: 1350, on: 1446 },
  { tests: 1362, on: 1438 },
  { tests: 1362, on: 1449 },
  { tests: 1352, on: 1425 },
  { tests: 1425, on: 1352 },
  { tests: 1425, on: 1448 },
  { tests: 1448, on: 1425 },
  { tests: 1342, on: 1425 },
  { tests: 1342, on: 1448 },
  { tests: 1360, on: 1366 },
  { tests: 1366, on: 1360 },
  { tests: 1370, on: 1360 },
  { tests: 1370, on: 1366 },
  { tests: 1360, on: 1370 },
  { tests: 1348, on: 1452 },
  { tests: 1452, on: 1348 },
  { tests: 1329, on: 1426 },
  { tests: 1426, on: 1329 },
  { tests: 1351, on: 1399 },
  { tests: 1399, on: 1351 },
  { tests: 1377, on: 1434 },
  { tests: 1424, on: 1434 },
  { tests: 1410, on: 1347 },
  { tests: 1347, on: 1410 },
  { tests: 1314, on: 1424 },
  { tests: 1338, on: 1441 },
  { tests: 1396, on: 1449 },
  { tests: 1421, on: 1457 },
]

const REPO = 'reatom/reatom'
const BASE = 'v1001'
const JOBS = 2
/** Generated files and entry points that many PRs touch in independent places. */
const SHARED_FILES = /(^|\/)(index\.ts|pnpm-lock\.yaml|package\.json)$/

/**
 * Verdicts of a person or an agent who read the results, with the commit that
 * they saw. `table` marks a verdict as old when the PR has a new commit.
 */
const VERDICTS = {
  'works as it is': {
    1333: '93777f91',
    1348: '1a69cf8a',
    1370: '86446d37',
    1377: '12b9d90f',
    1403: 'd012e81d',
  },
  'text only, merges': {
    1326: 'a26d60a7',
    1369: 'c3556b5d',
    1381: '8901d277',
  },
  'small rebase': {
    1185: '5cd057ef',
    1297: '7b374c5f',
    1314: '8922ad92',
    1338: '44bed0c6',
    1351: 'eee5073c',
    1352: 'be8bffb4',
    1410: '72347489',
    1424: '8813765d',
  },
  'covered by another PR': {
    1356: '68ad0132',
    1362: 'c404ba91',
    1418: '2546aade',
    1419: 'cc064099',
    1420: '5bc7514e',
    1421: 'f002a534',
    1423: '9ed774ee',
  },
  'covered by v1001': {
    1186: '37a0f855',
    1195: '7660c099',
    1196: '88b5a5e1',
    1202: 'a99312cb',
    1335: 'fc136e0d',
    1368: '22a38558',
    1422: '908c46fc',
  },
  'needs a decision': {
    1277: '60a1444c',
    1329: 'ab6f62a6',
    1350: '7efb7a74',
    1360: 'd9747067',
    1366: '7892a149',
    1367: 'f06ba5eb',
    1396: 'a8086460',
    1414: '7b6c41de',
  },
  'rebase by hand': {
    1267: '0c1c7b25',
    1268: '6a3052be',
    1278: '044fe9ca',
    1325: '11c905a9',
    1328: '1ffecd13',
    1337: 'bc24b65e',
    1346: '99e9d7c7',
    1349: '9efa3097',
    1361: '66c70ff3',
  },
  'breaks a case': {
    1342: '3af593fa',
    1425: '6f38a4e3',
  },
  'for an old branch': {
    832: '5edc09cf',
    1031: 'fff6d157',
    1063: '4ec253d8',
    1098: '0424a06e',
    1113: '64aee951',
    1114: '7493fe80',
    1189: 'a9c9bc9b',
    1204: '0f37227b',
    1227: 'dfc351fc',
    1240: 'b4c78eea',
    1249: '0771a1ba',
    1477: '99f0b98a',
  },
}

const argv = process.argv.slice(2)
const option = (name) => {
  const index = argv.indexOf(`--${name}`)
  return index < 0 ? undefined : argv.splice(index, 2)[1]
}
const out = resolve(option('out') ?? 'pr-map')
const only = option('only')?.split(',').map(Number)
const command = argv[0] ?? 'check'
const clone = join(out, 'repo')
const results = join(out, 'results')
const prefix = (process.env.PR_MAP_RUN ?? '').split(' ').filter(Boolean)

const git = (...args) =>
  execFileSync('git', args, {
    cwd: clone,
    encoding: 'utf8',
    maxBuffer: 1 << 28,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trimEnd()
const lines = (text) => text.split('\n').filter(Boolean)
const hash = (value) =>
  createHash('sha1').update(value).digest('hex').slice(0, 12)
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))
const save = (kind, key, value) => {
  mkdirSync(join(results, kind), { recursive: true })
  writeFileSync(
    join(results, kind, `${key}.json`),
    JSON.stringify(value, null, 1),
  )
}
const load = (kind, key) => {
  const file = join(results, kind, `${key}.json`)
  return existsSync(file) ? readJson(file) : undefined
}

const run = (cwd, args, { heavy = false } = {}) =>
  new Promise((done) => {
    const [file, ...rest] = heavy ? [...prefix, ...args] : args
    execFile(
      file,
      rest,
      {
        cwd,
        maxBuffer: 1 << 28,
        timeout: 300_000,
        env: { ...process.env, CI: '', NO_COLOR: '1' },
      },
      (error, stdout, stderr) =>
        done({ ok: !error, text: `${stdout}\n${stderr}` }),
    )
  })

// ---------------------------------------------------------------- merging

const base = () => git('rev-parse', `origin/${BASE}`)
const prs = () => readJson(join(out, 'prs.json'))

const commitTree = (tree, message) =>
  git(
    '-c',
    'user.name=pr-map',
    '-c',
    'user.email=pr-map@localhost',
    'commit-tree',
    tree,
    '-p',
    base(),
    '-m',
    message,
  )

/** `git merge-tree`, with the conflicting files when it does not merge. */
const mergeTree = (...args) => {
  try {
    return {
      tree: git('merge-tree', '--write-tree', '--name-only', ...args),
      files: [],
    }
  } catch (error) {
    const [tree, ...rest] = String(error.stdout).split('\n')
    if (error.status !== 1) throw error
    return { tree, files: rest.slice(0, rest.indexOf('')) }
  }
}

/** Writes a tree with some files replaced (`null` deletes a file). */
const patchTree = (tree, files) => {
  const env = { ...process.env, GIT_INDEX_FILE: join(out, `index-${tree}`) }
  const call = (args, input) =>
    execFileSync('git', args, { cwd: clone, env, input, encoding: 'utf8' })
  call(['read-tree', tree])
  for (const [file, text] of Object.entries(files)) {
    if (text === null) call(['update-index', '--force-remove', file])
    else {
      const blob = call(['hash-object', '-w', '--stdin'], text).trim()
      call(['update-index', '--add', '--cacheinfo', `100644,${blob},${file}`])
    }
  }
  const patched = call(['write-tree']).trim()
  rmSync(env.GIT_INDEX_FILE, { force: true })
  return patched
}

const show = (tree, file) => git('show', `${tree}:${file}`) + '\n'

/**
 * A small rebase, written down: for each conflicting file, the side to take in
 * each conflict (`base`, `pr`, `both`) or the text to put there, and then
 * replacements in the result.
 */
const applyResolution = (tree, resolution) => {
  const files = {}
  for (const [file, { hunks = [], replace = [], drop }] of Object.entries(
    resolution,
  )) {
    if (drop) {
      files[file] = null
      continue
    }
    let index = 0
    let text = show(tree, file).replace(
      /^<<<<<<< .*\n([\s\S]*?)^=======\n([\s\S]*?)^>>>>>>> .*\n/gm,
      (_, ours, theirs) => {
        const choice = hunks[index++]
        if (choice === 'base') return ours
        if (choice === 'pr') return theirs
        if (choice === 'both') return ours + theirs
        if (typeof choice === 'string') return choice
        if (typeof choice === 'function') return choice(ours, theirs)
        throw new Error(`${file}: no resolution for conflict ${index}`)
      },
    )
    for (const [from, to] of replace) {
      if (!text.includes(from)) throw new Error(`${file}: no "${from}"`)
      text = text.replace(from, () => to)
    }
    files[file] = text
  }
  return patchTree(tree, files)
}

/** The PR on top of the base: `{ commit }` or `{ conflicts }`, or both. */
const integrate = (number) => {
  const merged = mergeTree(base(), `refs/pr/${number}`)
  if (merged.files.length === 0)
    return { conflicts: [], commit: commitTree(merged.tree, `#${number}`) }
  const resolution = RESOLUTIONS[number]
  if (!resolution) return { conflicts: merged.files }
  return {
    conflicts: merged.files,
    commit: commitTree(applyResolution(merged.tree, resolution), `#${number}`),
  }
}

// ---------------------------------------------------------------- suites

const SUITES = {
  core: [
    ['unit', []],
    ['browser', ['--config=vitest.browser.config.ts']],
  ],
  react: [['', []]],
  jsx: [['', []]],
  preact: [
    ['unit', []],
    ['browser', ['--config=vitest.browser.config.ts']],
  ],
  vite: [['', []]],
  zod: [['', []]],
  opentelemetry: [['', []]],
  'eslint-plugin': [['', []]],
  'solid-js': [['', []]],
  ux: [['', []]],
}

const isSource = (file) =>
  /^packages\/[^/]+\/src\//.test(file) && packageOf(file) in SUITES
const isTest = (file) => /\.test(-d)?\.(browser\.)?tsx?$|\.test\./.test(file)
const inBrowser = (name, file) =>
  name === 'preact' ? /\.test\.tsx$/.test(file) : file.includes('.browser.')
const packageOf = (file) => file.match(/^packages\/([^/]+)\//)?.[1]

/** A worktree that can hold any tree, with a matching build of the core. */
class Desk {
  constructor(name) {
    this.name = name
    this.cwd = join(out, name)
    this.dist = undefined
    this.locked = undefined
  }

  async load(tree) {
    git('-C', this.cwd, 'read-tree', '-u', '--reset', tree)
    const lock = lines(
      git('ls-tree', '-r', tree, '--', 'pnpm-lock.yaml', 'packages'),
    )
      .filter((line) => /pnpm-lock\.yaml$|package\.json$/.test(line))
      .join()
    this.locked ??= lines(
      git('ls-tree', '-r', base(), '--', 'pnpm-lock.yaml', 'packages'),
    )
      .filter((line) => /pnpm-lock\.yaml$|package\.json$/.test(line))
      .join()
    if (lock !== this.locked) {
      const install = await run(this.cwd, [
        'pnpm',
        'install',
        '--ignore-scripts',
        '--no-frozen-lockfile',
        '--prefer-offline',
      ])
      if (!install.ok) return `install failed: ${install.text.slice(-400)}`
      this.locked = lock
    }
    const source = git('rev-parse', `${tree}:packages/core/src`)
    if (source !== this.dist) {
      const dist = join(this.cwd, 'packages/core/dist')
      const cached = join(out, 'dist', source)
      if (existsSync(cached)) {
        cpSync(cached, dist, { recursive: true })
      } else {
        const build = await run(
          join(this.cwd, 'packages/core'),
          ['pnpm', 'run', 'build'],
          { heavy: true },
        )
        if (!build.ok) {
          this.dist = undefined
          return `build failed: ${build.text.slice(0, 3000)}`
        }
        cpSync(dist, cached, { recursive: true })
      }
      this.dist = source
    }
  }

  /** Runs one suite, or some files of it. Returns the failed tests. */
  async suite(name, [kind, args], files = []) {
    const report = join(out, `${this.name}-report.json`)
    const once = async () => {
      rmSync(report, { force: true })
      const { text } = await run(
        join(this.cwd, 'packages', name),
        [
          'pnpm',
          'exec',
          'vitest',
          'run',
          ...args,
          '--reporter=json',
          `--outputFile=${report}`,
          ...files,
        ],
        { heavy: true },
      )
      if (!existsSync(report))
        return { passed: 0, failed: ['(suite did not start)'], text }
      const { testResults } = readJson(report)
      const tests = testResults.flatMap((file) => {
        const path = file.name.slice(file.name.indexOf('/src/') + 5)
        return file.assertionResults.length || file.status === 'passed'
          ? file.assertionResults.map((test) => ({
              id: `${path} > ${test.fullName.trim()}`,
              status: test.status,
              message: test.failureMessages?.[0]?.slice(0, 300),
            }))
          : [{ id: `${path} (file)`, status: 'failed', message: file.message }]
      })
      const failed = tests.filter((test) => test.status === 'failed')
      return {
        passed: tests.filter((test) => test.status === 'passed').length,
        failed: failed.map((test) => test.id),
        messages: Object.fromEntries(
          failed.slice(0, 12).map((test) => [test.id, test.message]),
        ),
      }
    }
    const first = await once()
    const label = kind ? `${name} ${kind}` : name
    // a browser run can stop early and report only a part of the tests
    const known = files.length
      ? 0
      : ((load('base', 'suites') ?? []).find((suite) => suite.label === label)
          ?.passed ?? 0)
    if (first.failed.length === 0 && first.passed >= known)
      return { label, ...first }
    // a second run separates a failure from a flaky test
    const second = await once()
    if (second.passed + second.failed.length < known)
      second.failed.push(`(only ${second.passed} of ${known} tests ran)`)
    return {
      label,
      ...second,
      flaky: first.failed.filter((id) => !second.failed.includes(id)),
      // a file that crashed the first time does not list its tests there
      failed: second.failed.filter(
        (id) =>
          first.failed.includes(id) ||
          id.startsWith('(only ') ||
          first.failed.includes(`${id.split(' > ')[0]} (file)`) ||
          first.failed.includes('(suite did not start)'),
      ),
    }
  }

  async suites(packages) {
    const reports = []
    for (const name of packages)
      for (const suite of SUITES[name] ?? [])
        reports.push(await this.suite(name, suite))
    return reports
  }

  async types(packages) {
    const errors = []
    for (const name of packages) {
      const cwd = join(this.cwd, 'packages', name)
      if (!existsSync(join(cwd, 'tsconfig.json'))) continue
      const { text } = await run(
        cwd,
        ['pnpm', 'exec', 'tsc', '--noEmit', '-p', 'tsconfig.json'],
        { heavy: true },
      )
      for (const line of lines(text))
        if (/error TS\d+/.test(line))
          errors.push(
            `${name}: ${line.replace(/\(\d+,\d+\)/, '').replaceAll(this.cwd, '')}`,
          )
    }
    return errors
  }

  async size() {
    const { text } = await run(join(this.cwd, 'packages/core'), [
      'pnpm',
      'exec',
      'size-limit',
      '--json',
      '--config',
      '.size-limit.json',
    ])
    try {
      const [atom, main] = JSON.parse(
        text.slice(text.indexOf('['), text.lastIndexOf(']') + 1),
      )
      return { atom: atom.size, main: main.size }
    } catch {
      return { error: text.slice(-300) }
    }
  }
}

/** Removes the failures that the base has too. */
const compare = (reports) => {
  const known = new Set(
    Object.values(load('base', 'suites') ?? {}).flatMap((suite) =>
      suite.failed.map((id) => `${suite.label}|${id}`),
    ),
  )
  return reports.map((report) => ({
    ...report,
    failed: report.failed.filter((id) => !known.has(`${report.label}|${id}`)),
  }))
}

const affected = (files) => {
  const names = new Set(
    files
      .filter((file) => /\/src\/|vitest|package\.json/.test(file))
      .map(packageOf)
      .filter((name) => name in SUITES),
  )
  if (
    files.some((file) => /^packages\/core\/src\//.test(file) && !isTest(file))
  )
    ['react', 'jsx', 'preact'].forEach((name) => names.add(name))
  return [...names]
}

const changed = (commit) => lines(git('diff', '--name-only', base(), commit))

/** Turns the expected failures that the PR adds into plain tests. */
const plainTests = (commit, files) =>
  Object.fromEntries(
    files.map((file) => [
      file,
      show(commit, file).replace(/\b(test|it)\.fails\(/g, '$1('),
    ]),
  )

const configsOf = (commit, files) =>
  Object.fromEntries(
    files
      .filter((file) => /vitest(\.browser)?\.config\.ts$/.test(file))
      .map((file) => [file, show(commit, file)]),
  )

/** Runs test files on a tree, each in the suite that includes it. */
const runFiles = async (desk, files) => {
  const reports = []
  for (const name of new Set(files.map(packageOf))) {
    const own = files
      .filter((file) => packageOf(file) === name)
      .map((file) => file.slice(`packages/${name}/`.length))
    for (const suite of SUITES[name] ?? []) {
      const part = own.filter(
        (file) =>
          !suite[0] || inBrowser(name, file) === (suite[0] === 'browser'),
      )
      if (part.length) reports.push(await desk.suite(name, suite, part))
    }
  }
  return reports
}

// ---------------------------------------------------------------- commands

const pool = async (items, work) => {
  const queue = [...items]
  await Promise.all(
    Array.from({ length: JOBS }, async (_, index) => {
      const desk = new Desk(index ? 'wB' : 'wA')
      for (let item; (item = queue.shift()) !== undefined;) {
        const start = Date.now()
        try {
          await work(desk, item)
        } catch (error) {
          console.error(item.number ?? item, error.stack)
        }
        const label = item.key ?? item.number ?? `${item.tests}-on-${item.on}`
        const time = ((Date.now() - start) / 1000).toFixed(0)
        console.error(`${label} ${time}s, ${queue.length} left`)
      }
    }),
  )
}

const setup = async () => {
  mkdirSync(out, { recursive: true })
  const url = `https://github.com/${REPO}.git`
  if (!existsSync(clone))
    execFileSync('git', ['clone', '--no-checkout', url, clone])
  git(
    'fetch',
    '-q',
    'origin',
    `+refs/heads/${BASE}:refs/remotes/origin/${BASE}`,
  )
  const fields =
    'number,title,author,isDraft,baseRefName,headRefOid,createdAt,updatedAt,closingIssuesReferences'
  const list = execFileSync(
    'gh',
    // prettier-ignore
    ['pr', 'list', '-R', REPO, '--state', 'open', '--limit', '200', '--json', fields],
    { encoding: 'utf8' },
  )
  writeFileSync(join(out, 'prs.json'), list)
  const refs = JSON.parse(list).map(
    ({ number }) => `+refs/pull/${number}/head:refs/pr/${number}`,
  )
  git('fetch', '-q', 'origin', ...refs)
  for (const name of ['wA', 'wB']) {
    const cwd = join(out, name)
    if (!existsSync(cwd)) git('worktree', 'add', '-q', '--detach', cwd, base())
    await run(cwd, ['pnpm', 'install', '--ignore-scripts', '--frozen-lockfile'])
  }
}

const checkBase = async () => {
  const desk = new Desk('wA')
  const broken = await desk.load(base())
  if (broken) throw new Error(broken)
  save('base', 'suites', await desk.suites(Object.keys(SUITES)))
  save('base', 'types', await desk.types(Object.keys(SUITES)))
  save('base', 'size', { commit: base(), ...(await desk.size()) })
}

const check = async () => {
  if (load('base', 'size')?.commit !== base()) await checkBase()
  const key = (pr) =>
    [pr.headRefOid, base(), hash(inspectable(RESOLUTIONS[pr.number]))].join()
  const list = prs().filter(
    (pr) =>
      pr.baseRefName === BASE &&
      (only
        ? only.includes(pr.number)
        : load('pr', pr.number)?.key !== key(pr)),
  )
  await pool(list, async (desk, pr) => {
    const { number } = pr
    const { conflicts, commit } = integrate(number)
    const result = { number, key: key(pr), head: pr.headRefOid, conflicts }
    if (!commit) {
      // the PR needs a rebase by hand: at least see if its tests fail today
      const ref = `refs/pr/${number}`
      const from = git('merge-base', base(), ref)
      result.files = lines(git('diff', '--name-only', from, ref))
      result.tests = result.files.filter(
        (file) =>
          isTest(file) && packageOf(file) in SUITES && existsIn(ref, file),
      )
      if (result.tests.length)
        result.before =
          (await desk.load(
            patchTree(base(), {
              ...plainTests(ref, result.tests),
              ...configsOf(ref, result.files),
            }),
          )) ?? compare(await runFiles(desk, result.tests))
    } else {
      const files = changed(commit)
      const packages = affected(files)
      const tests = files.filter(
        (file) =>
          isTest(file) && packageOf(file) in SUITES && existsIn(commit, file),
      )
      const configs = configsOf(commit, files)
      Object.assign(result, { commit, files, tests })
      if (tests.length) {
        const overlay = patchTree(base(), {
          ...plainTests(commit, tests),
          ...configs,
        })
        result.before =
          (await desk.load(overlay)) ?? compare(await runFiles(desk, tests))
      }
      const source = files.some((file) => /\/src\//.test(file) && !isTest(file))
      if (packages.length && (source || Object.keys(configs).length)) {
        const broken = await desk.load(commit)
        if (broken) result.broken = broken
        else {
          result.after = compare(await desk.suites(packages))
          const known = load('base', 'types')
          const own = new Set(files.filter(isSource).map(packageOf))
          result.types = (await desk.types(own)).filter(
            (error) => !known.includes(error),
          )
          if (files.some((file) => file.startsWith('packages/core/src/')))
            result.size = await desk.size()
        }
      }
    }
    save('pr', number, result)
  })
}

/** A text that changes when a resolution changes, functions included. */
const inspectable = (value) =>
  JSON.stringify(value ?? null, (_, item) =>
    typeof item === 'function' ? String(item) : item,
  )

const existsIn = (tree, file) => {
  try {
    git('cat-file', '-e', `${tree}:${file}`)
    return true
  } catch {
    return false
  }
}

const sourceFiles = (result) =>
  (result.files ?? []).filter(
    (file) =>
      /^packages\/[^/]+\/src\//.test(file) &&
      !isTest(file) &&
      !SHARED_FILES.test(file),
  )

/** Only merges, without tests: enough to find the pairs with `pairs`. */
const merge = () => {
  for (const pr of prs()) {
    const wanted = only ? only.includes(pr.number) : pr.baseRefName === BASE
    if (!wanted || load('pr', pr.number)?.head === pr.headRefOid) continue
    const { conflicts, commit } = integrate(pr.number)
    const files = commit ? changed(commit) : undefined
    save('pr', pr.number, {
      number: pr.number,
      head: pr.headRefOid,
      conflicts,
      commit,
      files,
      tests: files?.filter(
        (file) =>
          isTest(file) && packageOf(file) in SUITES && existsIn(commit, file),
      ),
    })
  }
}

/** Pairs of PRs that change the same source file: merge both, run the suites. */
const pairs = async () => {
  const list = prs()
    .map((pr) => ({ ...pr, ...load('pr', pr.number) }))
    .filter((pr) => pr.commit)
  const work = []
  for (const a of list)
    for (const b of list) {
      if (a.number >= b.number) continue
      const key = `${a.number}-${b.number}`
      if (
        only &&
        !only.includes(a.number) &&
        !only.includes(b.number) &&
        !argv.includes(key)
      )
        continue
      const shared = sourceFiles(a).filter((f) => sourceFiles(b).includes(f))
      if (!shared.length) continue
      const heads = [a.commit, b.commit]
      const merged = mergeTree(`--merge-base=${base()}`, ...heads)
      const pair = { a: a.number, b: b.number, shared, conflicts: merged.files }
      const sourceConflict = merged.files.some((file) => !isTest(file))
      if (merged.files.length === 0) work.push({ key, pair, tree: merged.tree })
      else if (!sourceConflict) {
        // both add tests at the same place: run the two versions of the file
        const both = {}
        for (const file of merged.files) {
          both[file] = show(a.commit, file)
          both[file.replace('.test', `.pr${b.number}.test`)] = show(
            b.commit,
            file,
          )
        }
        work.push({ key, pair, tree: patchTree(merged.tree, both) })
      } else save('pair', key, pair)
    }
  console.error(`${work.length} pairs merge and need a run`)
  await pool(work, async (desk, { key, pair, tree }) => {
    const commit = commitTree(tree, key)
    const broken = await desk.load(commit)
    const packages = affected(changed(commit))
    const reports = broken ? [] : compare(await desk.suites(packages))
    const size =
      broken || !packages.includes('core') ? undefined : await desk.size()
    save('pair', key, { ...pair, broken, reports, size })
  })
}

/** Runs the tests of one PR on the code of another one. */
const prove = async () => {
  const list = PROOFS.filter(
    ({ tests, on }) => !only || only.includes(tests) || only.includes(on),
  )
  await pool(list, async (desk, { tests, on }) => {
    const from = load('pr', tests)
    const to = load('pr', on)
    if (!to?.commit || !from?.tests?.length)
      return save('proof', `${tests}-on-${on}`, {
        tests,
        on,
        broken: 'no tree',
      })
    const own = from.tests
    const source = from.commit ?? `refs/pr/${tests}`
    const overlay = patchTree(to.commit, plainTests(source, own))
    const broken = await desk.load(overlay)
    const reports = broken ? [] : compare(await runFiles(desk, own))
    save('proof', `${tests}-on-${on}`, { tests, on, broken, reports })
  })
}

/** Merges the named PRs one after another and runs the suites once. */
const together = async () => {
  const numbers = argv.slice(1).map(Number)
  let head = base()
  const skipped = []
  for (const number of numbers) {
    const merged = mergeTree(
      `--merge-base=${base()}`,
      head,
      load('pr', number).commit,
    )
    if (merged.files.length) skipped.push({ number, files: merged.files })
    else head = commitTree(merged.tree, `with #${number}`)
  }
  const desk = new Desk('wA')
  const broken = await desk.load(head)
  const reports = broken
    ? []
    : compare(await desk.suites(affected(changed(head))))
  const result = { numbers, skipped, broken, reports, size: await desk.size() }
  save('together', hash(numbers.join()), result)
  console.log(JSON.stringify(result, null, 1))
}

const failures = (reports) =>
  Array.isArray(reports) ? reports.flatMap((report) => report.failed) : []

const table = () => {
  const baseSize = load('base', 'size')
  const rows = prs()
    .sort((a, b) => a.number - b.number)
    .map((pr) => {
      const result = load('pr', pr.number) ?? {}
      const count = (reports) =>
        reports === undefined
          ? '–'
          : typeof reports === 'string'
            ? 'did not run'
            : `${failures(reports).length} failed`
      const passed = (result.after ?? []).reduce((sum, r) => sum + r.passed, 0)
      const head = pr.headRefOid.slice(0, 8)
      const [group, seen] =
        Object.entries(VERDICTS)
          .map(([name, numbers]) => [name, numbers[pr.number]])
          .find(([, commit]) => commit) ?? []
      return [
        `[#${pr.number}](https://github.com/${REPO}/pull/${pr.number})`,
        `\`${pr.author.login.replace(/^app\//, '') || 'bot'}\``,
        !group ? '–' : seen === head ? group : `${group} (older commit)`,
        `\`${head}\``,
        pr.baseRefName === BASE
          ? result.conflicts?.length
            ? `conflict in ${result.conflicts.length}${result.commit ? ', resolved' : ''}`
            : 'clean'
          : `for \`${pr.baseRefName}\``,
        count(result.before),
        result.broken
          ? 'did not build'
          : result.after
            ? `${passed} passed, ${failures(result.after).length} failed`
            : '–',
        result.types ? String(result.types.length) : '–',
        result.size?.atom
          ? `${result.size.atom} (${signed(result.size.atom - baseSize.atom)})`
          : '–',
      ]
    })
  const head = [
    'PR',
    'Author',
    'Group',
    'Commit',
    'Merge',
    'Its tests without it',
    'Suites with it',
    'New type errors',
    '`raw atom`, B',
  ]
  console.log(`Base: \`${BASE}\` at \`${baseSize.commit.slice(0, 8)}\`\n`)
  for (const row of [head, head.map(() => '---'), ...rows])
    console.log(`| ${row.join(' | ')} |`)
}

const signed = (value) => (value > 0 ? `+${value}` : String(value))

await { setup, check, merge, pairs, prove, together, table }[command]()
