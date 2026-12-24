import { expect, test, vi } from 'test'
import { afterAll } from 'vitest'

import { sleep, wrap } from '..'
import {
  action,
  addGlobalExtension,
  atom,
  computed,
  EXTENSIONS,
  notify,
  withActions,
  withMiddleware,
} from '../core'
import { connectLogger, log } from './connectLogger'
import { getStackTrace } from './getStackTrace'

// a second build of the package on the same page, for example ESM and CommonJS
const secondCopy = './connectLogger?copy'
const copy = await import(/* @vite-ignore */ secondCopy)
// a copy reads its environment when it connects `log`
const browserCopy = await import(/* @vite-ignore */ secondCopy + '&browser')

// do not log in other test files
afterAll(() => void EXTENSIONS.pop())

// prevent tests flickering
let normalizeFrameIds = (stack: string) => {
  let nextId = 1
  let idMap = new Map<string, number>()
  return stack.replace(/\[#(\d+)\]/g, (_, raw) => {
    let mapped = idMap.get(raw)
    if (mapped === undefined) idMap.set(raw, (mapped = nextId++))
    return `[#${mapped}]`
  })
}

test('calc deps graph', async () => {
  const counter = atom(0, 'counter').extend(
    withActions((target) => ({
      inc: () => target.set((s) => s + 1),
    })),
  )
  const doubled = computed(() => counter() * 2, 'doubled')
  const isEven = computed(() => counter() % 2 === 0, 'isEven')

  let stack = ''
  computed(() => {
    ;`Count: ${counter()}, Doubled: ${doubled()}, Is Even: ${isEven()}`
    stack = normalizeFrameIds(getStackTrace())
  }, 'effect').subscribe()

  // prettier-ignore
  expect(stack).toBe(
    `
─effect[#1]
 ├─ counter[#2]
 ├─ doubled[#3]
 │  └─ counter[#2]
 └─ isEven[#4]
    └─ counter[#2]`.slice(1),
  )

  counter.inc()
  await wrap(sleep())

  // prettier-ignore
  expect(stack).toBe(
`
─effect[#1]
 ├─ counter[#2]
 │  └─ counter.inc[#3]
 ├─ doubled[#4]
 │  └─ counter[#2]
 └─ isEven[#5]
    └─ counter[#2]`.slice(1),
)
})

test('BFS log simplification', () => {
  const a = atom(0, 'a')
  const b = computed(() => a(), 'b')
  const c = computed(() => b(), 'c')
  const d = computed(() => b() + c(), 'd')

  let stack = ''
  computed(() => {
    d()
    stack = normalizeFrameIds(getStackTrace())
  }, 'effect').subscribe()

  a.set(1)
  notify()

  // prettier-ignore
  expect(stack).toBe(
    // there should be NO ` ─ a` after the second `b`
    `
─effect[#1]
 └─ d[#2]
    ├─ b[#3]
    │  └─ a[#4]
    └─ c[#5]
       └─ b[#3]`.slice(1),
  )
})

test('connectLogger match', () => {
  const consoleSpy = vi
    .spyOn(console, 'groupCollapsed')
    .mockImplementation(() => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'groupEnd').mockImplementation(() => {})

  connectLogger({
    match: (name) => name === 'allowed',
  })

  const allowed = atom(0, 'allowed')
  const blocked = atom(0, 'blocked')

  allowed.subscribe(() => {})
  blocked.subscribe(() => {})

  allowed.set(1)
  blocked.set(1)
  notify()

  const logs = (consoleSpy.mock.calls as unknown[][]).map((call) => call[0])
  expect(logs.some((log) => String(log).includes('allowed'))).toBe(true)
  expect(logs.some((log) => String(log).includes('blocked'))).toBe(false)

  vi.restoreAllMocks()
})

test('a widget that is built again logs each update once', () => {
  const groupSpy = vi
    .spyOn(console, 'groupCollapsed')
    .mockImplementation(() => {})
  vi.spyOn(console, 'groupEnd').mockImplementation(() => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})

  const buildWidget = (ignored: string) => {
    connectLogger({ match: (name) => name !== ignored })
    const save = action(() => 'saved', 'widget.save')
    const close = action(() => 'closed', 'widget.close')
    return () => {
      groupSpy.mockClear()
      save()
      close()
      log('done')
      notify()
      return (groupSpy.mock.calls as unknown[][]).map((call) =>
        String(call[0]).replace(/^.*?m.*?m (\S+) .*$/s, '$1'),
      )
    }
  }

  const click = buildWidget('')
  expect(click()).toEqual(['widget.save', 'widget.close', 'LOG'])

  const clickAgain = buildWidget('widget.close')
  expect(clickAgain()).toEqual(['widget.save', 'LOG'])

  vi.restoreAllMocks()
})

test('another widget does not reveal a value that a filter hides', () => {
  const groupSpy = vi
    .spyOn(console, 'groupCollapsed')
    .mockImplementation(() => {})
  vi.spyOn(console, 'groupEnd').mockImplementation(() => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})

  connectLogger({ match: (name) => name !== 'privateInput' })
  const privateInput = atom('', 'privateInput')

  connectLogger()
  privateInput.set('secret')
  notify()
  connectLogger({ match: (name) => name !== 'noise' })
  privateInput.set('another secret')
  notify()

  expect(groupSpy).not.toHaveBeenCalled()

  vi.restoreAllMocks()
})

test('a filter also covers waiting logs and an own action named LOG', () => {
  const groupSpy = vi
    .spyOn(console, 'groupCollapsed')
    .mockImplementation(() => {})
  vi.spyOn(console, 'groupEnd').mockImplementation(() => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})

  connectLogger({ match: () => false })
  const audit = action((value: string) => [value], 'LOG')
  log('secret')
  log.label('password', 'secret')
  connectLogger()
  audit('secret')
  notify()

  expect(groupSpy).not.toHaveBeenCalled()

  // the own action also keeps a filter that shows it
  const visible = action((value: string) => [value], 'LOG')
  connectLogger({ match: () => false })
  visible('public')
  notify()
  expect(groupSpy).toHaveBeenCalledTimes(1)

  vi.restoreAllMocks()
})

test('another widget does not reveal a value that an extension adds', () => {
  vi.spyOn(console, 'groupCollapsed').mockImplementation(() => {})
  vi.spyOn(console, 'groupEnd').mockImplementation(() => {})
  const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})

  connectLogger({ match: () => false })
  addGlobalExtension((target) =>
    target.name === 'request'
      ? target.extend(withMiddleware(() => (next, url) => next(url, 'token')))
      : target,
  )
  connectLogger()
  // remove the extension that adds the token, the logger is after it
  const request = action((url: string, _token?: string) => url, 'request')
  EXTENSIONS.splice(-2, 1)
  request('/users')
  notify()

  const printed = (logSpy.mock.calls as unknown[][]).flat()
  expect(printed).toContain('/users')
  expect(printed).not.toContain('token')

  vi.restoreAllMocks()
})

test('two copies of the package log each update once and keep their own log', () => {
  const groupSpy = vi
    .spyOn(console, 'groupCollapsed')
    .mockImplementation(() => {})
  vi.spyOn(console, 'groupEnd').mockImplementation(() => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})

  connectLogger()
  copy.log('not connected')
  notify()
  expect(groupSpy).not.toHaveBeenCalled()

  copy.connectLogger()
  copy.log('connected')
  notify()
  expect(groupSpy).toHaveBeenCalledTimes(1)

  action(() => 'saved', 'save')()
  notify()
  expect(groupSpy).toHaveBeenCalledTimes(2)

  copy.connectLogger({ match: () => false })
  copy.log('hidden')
  log('visible')
  notify()
  expect(groupSpy).toHaveBeenCalledTimes(3)

  vi.restoreAllMocks()
})

test('an action that calls notify() inside itself is logged once it returns', () => {
  const groupSpy = vi
    .spyOn(console, 'groupCollapsed')
    .mockImplementation(() => {})
  vi.spyOn(console, 'groupEnd').mockImplementation(() => {})
  const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
  const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

  connectLogger({ match: (name) => name === 'flushing' })
  const flushing = action(() => {
    try {
      return 'done'
    } finally {
      notify()
    }
  }, 'flushing')

  flushing()
  notify()

  const titles = (groupSpy.mock.calls as unknown[][]).map((call) =>
    String(call[0]),
  )
  const logged = (logSpy.mock.calls as unknown[][]).map((call) => call[0])
  vi.restoreAllMocks()

  expect(errorSpy).not.toHaveBeenCalled()
  expect(titles.filter((title) => title.includes(' flushing '))).toHaveLength(1)
  expect(logged).toContain('done')
})

test('an action that throws is logged with its error', () => {
  const groupSpy = vi
    .spyOn(console, 'groupCollapsed')
    .mockImplementation(() => {})
  vi.spyOn(console, 'groupEnd').mockImplementation(() => {})
  const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
  const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

  connectLogger({ match: (name) => name === 'failing' })
  const failing = action(() => {
    throw new Error('failed')
  }, 'failing')

  expect(() => failing()).toThrow('failed')
  notify()

  const titles = (groupSpy.mock.calls as unknown[][]).map((call) =>
    String(call[0]),
  )
  const logged = (logSpy.mock.calls as unknown[][]).map((call) => call[0])
  vi.restoreAllMocks()

  expect(errorSpy).not.toHaveBeenCalled()
  expect(titles.filter((title) => title.includes(' failing '))).toHaveLength(1)
  expect(
    logged.some(
      (value) => value instanceof Error && value.message === 'failed',
    ),
  ).toBe(true)
})

test('log.state logs only when data changes', () => {
  vi.spyOn(console, 'groupCollapsed').mockImplementation(() => {})
  vi.spyOn(console, 'groupEnd').mockImplementation(() => {})
  const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})

  connectLogger()
  log('test')
  notify()
  consoleSpy.mockClear()

  log.state('testKey', 1)
  notify()
  // one for the timestamp and one for the log
  expect(consoleSpy).toHaveBeenCalledTimes(1)

  log.state('testKey', 1)
  notify()
  expect(consoleSpy).toHaveBeenCalledTimes(1)

  log.state('testKey', 2)
  notify()
  expect(consoleSpy).toHaveBeenCalledTimes(2)

  log.state('testKey', 2)
  notify()
  expect(consoleSpy).toHaveBeenCalledTimes(2)

  log.state('differentKey', { value: 1 })
  notify()
  expect(consoleSpy).toHaveBeenCalledTimes(3)

  vi.restoreAllMocks()
})

test('log.label uses the label as the logger title', () => {
  const groupSpy = vi
    .spyOn(console, 'groupCollapsed')
    .mockImplementation(() => {})
  vi.spyOn(console, 'groupEnd').mockImplementation(() => {})
  const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})

  connectLogger()

  const payload = { ok: true }
  const result = log.label('fetch payload', payload, 42)
  notify()

  expect(result).toEqual([payload, 42])

  const titles = (groupSpy.mock.calls as unknown[][]).map((call) => call[0])
  expect(titles.some((title) => String(title).includes('fetch payload'))).toBe(
    true,
  )
  expect(titles.some((title) => String(title).includes('LOG.label'))).toBe(
    false,
  )
  expect(
    (consoleSpy.mock.calls as unknown[][]).some((call) => call[0] === payload),
  ).toBe(true)

  vi.restoreAllMocks()
})

test('log.label formats the group title in the browser', () => {
  const globals = globalThis as typeof globalThis & {
    window?: object
    document?: object
  }
  const hadWindow = 'window' in globals
  const hadDocument = 'document' in globals
  const prevWindow = globals.window
  const prevDocument = globals.document
  globals.window = prevWindow ?? {}
  globals.document = prevDocument ?? {}

  const groupSpy = vi
    .spyOn(console, 'groupCollapsed')
    .mockImplementation(() => {})
  vi.spyOn(console, 'groupEnd').mockImplementation(() => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})

  browserCopy.connectLogger()

  browserCopy.log.label('fetch payload', 1)
  notify()

  const labelCall = (groupSpy.mock.calls as unknown[][]).find(
    (call) => call[0] === '%c%s' && String(call[2]).includes('fetch payload'),
  )
  expect(labelCall).toBeTruthy()
  expect(String(labelCall?.[1]).includes('background:')).toBe(true)
  expect(String(labelCall?.[2]).includes('LOG.label')).toBe(false)

  vi.restoreAllMocks()
  if (hadWindow) globals.window = prevWindow
  else Reflect.deleteProperty(globals, 'window')
  if (hadDocument) globals.document = prevDocument
  else Reflect.deleteProperty(globals, 'document')
})

test('logs the first recomputation after an undefined initial value', () => {
  const group = vi.spyOn(console, 'groupCollapsed').mockImplementation(() => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'groupEnd').mockImplementation(() => {})
  const count = atom(0, 'count')
  connectLogger({ match: (name) => name === 'derived' })
  const derived = computed(() => count() || undefined, 'derived')
  EXTENSIONS.pop()
  try {
    derived()
    count.set(1)
    derived()
    notify()
    expect(group).toHaveBeenCalledTimes(1)
  } finally {
    vi.restoreAllMocks()
  }
})
