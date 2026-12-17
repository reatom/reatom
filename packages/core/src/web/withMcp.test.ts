import { afterEach, expect, test, vi } from 'test'

import {
  abortVar,
  action,
  atom,
  context,
  ReatomAbortController,
  withAbort,
  withMcp,
  wrap,
} from '..'

interface Position {
  grid: number[][]
  score: number
  seed: number
  firstSpawn?: 2 | 4
}

let input: Position = {
  grid: [
    [2, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 4],
  ],
  score: 12,
  seed: 0xffffffff,
  firstSpawn: 4,
}

let inputSchema = {
  type: 'object',
  properties: {
    grid: {
      type: 'array',
      items: { type: 'array', items: { type: 'integer' } },
    },
    score: { type: 'integer' },
    seed: { type: 'integer', minimum: 0, maximum: 0xffffffff },
    firstSpawn: { enum: [2, 4] },
  },
  required: ['grid', 'score', 'seed'],
}

interface Tool {
  name: string
  execute(input: object, options?: { signal: AbortSignal }): Promise<unknown>
}

let mockRegistry = () => ({
  registerTool:
    vi.fn<
      (tool: Tool, options: { signal: AbortSignal }) => void | Promise<void>
    >(),
})

afterEach(() => {
  vi.unstubAllGlobals()
})

test('navigator tool loads a position in the registering context and unregisters once', async () => {
  let registry = { ...mockRegistry(), unregisterTool: vi.fn() }
  vi.stubGlobal('navigator', { modelContext: registry })
  let position = atom<Position | null>(null, 'position')
  let startChallenge = action((next: Position) => {
    position.set(next)
    return { loaded: true }
  }, 'startChallenge').extend(
    withMcp({ description: 'Load a position', inputSchema }),
  )
  expect(registry.registerTool).toHaveBeenCalledTimes(0)

  let owner = context.start()
  let unregister = await wrap(owner.run(startChallenge.registerMcp))
  let [tool, { signal }] = registry.registerTool.mock.calls[0]!
  expect(tool).toMatchObject({
    name: 'startChallenge',
    description: 'Load a position',
    inputSchema,
  })
  expect(await wrap(tool.execute(input))).toEqual({ loaded: true })
  expect(owner.run(position)).toEqual(input)
  expect(position()).toBeNull()

  unregister()
  unregister()
  expect(signal.aborted).toBe(true)
  expect(registry.unregisterTool).toHaveBeenCalledExactlyOnceWith(
    'startChallenge',
  )
  await expect(tool.execute(input)).rejects.toMatchObject({
    name: 'AbortError',
  })
})

test('document registration waits for the browser and reads fresh atom snapshots', async () => {
  let registry = mockRegistry()
  let legacy = mockRegistry()
  vi.stubGlobal('document', { modelContext: registry })
  vi.stubGlobal('navigator', { modelContext: legacy })
  let pending = Promise.withResolvers<void>()
  registry.registerTool.mockReturnValue(pending.promise)
  let score = atom(0, 'score').extend(
    withMcp({
      name: 'readScore',
      description: 'Read score',
      annotations: { readOnlyHint: true },
    }),
  )
  let registered = vi.fn()
  let ready = score.registerMcp()
  ready.then(registered)
  await wrap(Promise.resolve())
  expect(registered).toHaveBeenCalledTimes(0)
  pending.resolve()
  let unregister = await wrap(ready)
  expect(legacy.registerTool).toHaveBeenCalledTimes(0)
  let [tool, { signal }] = registry.registerTool.mock.calls[0]!
  expect(tool).toMatchObject({
    name: 'readScore',
    annotations: { readOnlyHint: true },
  })
  expect(await wrap(tool.execute({}))).toBe(0)
  score.set(16)
  expect(await wrap(tool.execute({}))).toBe(16)
  unregister()
  expect(signal.aborted).toBe(true)
})

test('toolManager receives nested metadata and disconnects with the owning scope', async () => {
  let registry = mockRegistry()
  vi.stubGlobal('window', { toolManager: registry })
  let modelContext = mockRegistry()
  vi.stubGlobal('document', { modelContext })
  let options = { description: 'Read score', outputSchema: { type: 'integer' } }
  let score = atom(0, 'score').extend(withMcp(options))
  let mount = action(() => score.registerMcp(), 'mount').extend(withAbort())
  let unregister = await wrap(mount())
  expect(modelContext.registerTool).toHaveBeenCalledTimes(0)
  let [tool, { signal }] = registry.registerTool.mock.calls[0]!
  expect(tool).toEqual({
    name: 'score',
    execute: expect.any(Function),
    naturalLanguageProperties: { ...options, inputSchema: { type: 'object' } },
  })
  expect(signal.aborted).toBe(false)
  mount.abort()
  expect(signal.aborted).toBe(true)
  unregister()
})

test('aborting one execution leaves the other call and registration active', async () => {
  let registry = mockRegistry()
  vi.stubGlobal('document', { modelContext: registry })
  let gate = Promise.withResolvers<void>()
  let saved = atom(0, 'saved')
  let save = action(async ({ score }: Position) => {
    await wrap(gate.promise)
    return saved.set(score)
  }, 'save').extend(withMcp({ description: 'Save score', inputSchema }))
  let unregister = await wrap(save.registerMcp())
  let [tool, { signal }] = registry.registerTool.mock.calls[0]!
  let call = new AbortController()
  let first = tool.execute(input, call)
  let second = tool.execute({ ...input, score: 21 })
  call.abort()
  await wrap(expect(first).rejects.toMatchObject({ name: 'AbortError' }))
  await wrap(
    expect(tool.execute(input, call)).rejects.toMatchObject({
      name: 'AbortError',
    }),
  )
  expect(saved()).toBe(0)
  gate.resolve()
  expect(await wrap(second)).toBe(21)
  expect(saved()).toBe(21)
  expect(signal.aborted).toBe(false)
  unregister()
})

test('registration failure does not unregister an existing tool', async () => {
  let registry = { ...mockRegistry(), unregisterTool: vi.fn() }
  vi.stubGlobal('navigator', { modelContext: registry })
  let score = atom(0, 'score').extend(withMcp({ description: 'Read score' }))
  let failure = new Error('Duplicate tool')
  registry.registerTool
    .mockImplementationOnce(() => {
      throw failure
    })
    .mockRejectedValueOnce(failure)
  for (let i = 0; i < 2; i++) {
    await wrap(expect(score.registerMcp()).rejects.toBe(failure))
    expect(registry.registerTool.mock.calls[i]![1].signal.aborted).toBe(true)
  }
  expect(registry.unregisterTool).toHaveBeenCalledTimes(0)
})

test('SSR and discovery-only registries are inert, globals are resolved at registration', async () => {
  vi.stubGlobal('window', undefined)
  vi.stubGlobal('document', undefined)
  vi.stubGlobal('navigator', undefined)
  let score = atom(0, 'score').extend(withMcp({ description: 'Read score' }))
  let unregister = await wrap(score.registerMcp())
  unregister()
  vi.stubGlobal('document', { modelContext: { getTools() {} } })
  let registry = mockRegistry()
  vi.stubGlobal('navigator', { modelContext: registry })
  unregister = await wrap(score.registerMcp())
  expect(registry.registerTool).toHaveBeenCalledOnce()
  unregister()
})

test('scope abort during registration removes a late legacy tool', async () => {
  let registry = { ...mockRegistry(), unregisterTool: vi.fn() }
  vi.stubGlobal('navigator', { modelContext: registry })
  let pending = Promise.withResolvers<void>()
  registry.registerTool.mockReturnValue(pending.promise)
  let score = atom(0, 'score').extend(withMcp({ description: 'Read score' }))
  let scope = new ReatomAbortController('mount')
  let ready = abortVar.run(scope, score.registerMcp)
  scope.abort()
  expect(registry.registerTool.mock.calls[0]![1].signal.aborted).toBe(true)
  pending.resolve()
  let unregister = await wrap(ready)
  unregister()
  expect(registry.unregisterTool).toHaveBeenCalledExactlyOnceWith('score')
})

test('tool errors propagate and unregister cancels in-flight wrapped work', async () => {
  let registry = mockRegistry()
  vi.stubGlobal('document', { modelContext: registry })
  let failure = new Error('Invalid score')
  let pending = Promise.withResolvers<void>()
  let saved = atom(0, 'saved')
  let save = action(async ({ score }: Position) => {
    if (score < 0) throw failure
    await wrap(pending.promise)
    saved.set(score)
  }, 'save').extend(withMcp({ description: 'Save score', inputSchema }))
  let unregister = await wrap(save.registerMcp())
  let [tool] = registry.registerTool.mock.calls[0]!
  await wrap(
    expect(tool.execute({ ...input, score: -1 })).rejects.toBe(failure),
  )
  let call = tool.execute(input)
  unregister()
  pending.resolve()
  await wrap(expect(call).rejects.toMatchObject({ name: 'AbortError' }))
  expect(saved()).toBe(0)
})
