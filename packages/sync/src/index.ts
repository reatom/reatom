import {
  type Action,
  action,
  type Atom,
  atom,
  bind,
  context,
  withActionMiddleware,
  withAsync,
  withMiddleware,
  wrap,
} from '@reatom/core'

/** One call of a shared action, as it is kept, sent and run again. */
export interface Command {
  /** Unique. The ids that `uid` makes inside the action start with it. */
  id: string
  name: string
  /** The encoded arguments. */
  params: string
  /** The encoded value of each `recorded` input, by its name. */
  inputs: Record<string, string>
}

/**
 * What a client keeps. The shown state is always `base` with `pending` run on
 * top of it. Plain JSON, so the application can persist it.
 */
export interface Journal {
  /**
   * Names this client's chain of commands. Two running clients must not share
   * it.
   */
  client: string
  /** The last command of the chain that the server answered. */
  last: string | null
  /** The server's revision of `base`. */
  revision: number
  /** The encoded state that the server confirmed. */
  base: string
  pending: Command[]
}

/** What the server keeps for one shared state. Plain JSON. */
export interface ServerRecord {
  revision: number
  /** The encoded state. */
  state: string
  clients: Record<string, { last: string; refused: RefusedCommand[] }>
}

export interface RefusedCommand {
  id: string
  reason: string
}

export interface SyncRequest {
  client: string
  after: string | null
  commands: Command[]
  revision: number
  /** The digest of the state the client expects after `commands`. */
  digest: string
}

export type SyncAnswer =
  /** The server does not know where these commands continue its chain. */
  | { fork: true }
  | {
      fork?: undefined
      revision: number
      /** The encoded state. Absent when the client's expectation is right. */
      state?: string
      refused: RefusedCommand[]
      /**
       * Both sides ran the same commands on the same state with different
       * results.
       */
      drift?: true
    }

/** Carries a request to `receive` and brings its answer back, or rejects. */
export type Transport = (request: SyncRequest) => Promise<SyncAnswer>

export interface Codec {
  stringify(value: unknown): string
  parse(text: string): any
}

export interface ShareOptions {
  /** The state that both sides hold. Only shared actions can write it. */
  atoms: Record<string, Atom<any>>
  /** The actions that travel, under the names the server accepts. */
  actions: Record<string, Action<any[], any>>
  /** Carries arguments, inputs and state. JSON by default. */
  codec?: Codec
  /**
   * Runs every call a second time, with the clock a year ahead, and throws when
   * the result differs: the action read something that is not recorded. For
   * development and tests.
   */
  check?: boolean
}

/** A refused command, as the application hears of it. */
export interface RefusedCall extends RefusedCommand {
  name: string
  params: unknown[]
}

export interface Shared {
  journal: Atom<Journal>
  /** Called when the server refused a command. Follow it with `withCallHook`. */
  refused: Action<[call: RefusedCall], RefusedCall>
  /**
   * Called with the names of the commands when the server got another result
   * than this client from the same state. A lost answer loses this signal.
   */
  drifted: Action<[names: string[]], string[]>
  /** Drops the commands the server did not confirm and begins a new chain. */
  discard: Action<[], void>
  /** @internal */
  _: {
    actions: Record<string, Action<any[], any>>
    codec: Codec
    initial(): string
    encode(): string
    rebuild(): void
    replay(
      state: string,
      commands: readonly Command[],
      allow?: Allow,
    ): { state: string; failed: { id: string; error: unknown }[] }
  }
}

type Allow = (name: string, params: any[]) => undefined

/**
 * Throw it in a shared action when a rule forbids the call. The user may read
 * the message.
 */
export class Refusal extends Error {
  override name = 'Refusal'
}

interface Execution {
  command: Command
  codec: Codec
  /** The atoms the command may write. */
  owner: object
  replayed: boolean
  ids: Record<string, number>
}

// Shared actions are synchronous, so plain variables are enough here.
/** The command that runs now. */
let current: null | Execution = null
/** The atoms the library itself writes now. */
let writing: null | object = null

/**
 * A value the action reads from its surroundings: the date, the language, a
 * local atom, or what the person saw. The device reads it once. Every later run
 * of the command, here or on the server, gets that value. One name holds one
 * value in the whole command, nested actions included.
 *
 * Call it before any branch: a run that needs a value the device did not record
 * fails, and the command is refused.
 *
 * @example
 *   const day = recorded('today', () => new Date().toLocaleDateString('sv'))
 */
export function recorded<T>(name: string, read: () => T): T {
  if (!current) return read()
  let { command, codec, replayed } = current
  if (!Object.hasOwn(command.inputs, name)) {
    if (replayed) {
      throw new Error(`"${name}" is not recorded in "${command.name}"`)
    }
    command.inputs[name] = codec.stringify(read())
  }
  return codec.parse(command.inputs[name]!)
}

/**
 * A new id. In a shared action it is the same wherever the command runs. The
 * name says what the id is for. Ids of one name are numbered in order, so a
 * thing that appears only in some branch needs a name of its own.
 */
export function uid(name: string): string {
  if (!current) return crypto.randomUUID()
  let n = (current.ids[name] = (current.ids[name] ?? 0) + 1)
  return `${current.command.id}-${name}-${n}`
}

let isPromise = (value: any) => {
  if (typeof value?.then !== 'function') return false
  value.then(undefined, () => {})
  return true
}

let assertSync = (name: string, result: unknown) => {
  if (isPromise(result)) {
    throw new TypeError(`Shared action "${name}" must be synchronous`)
  }
}

function execute<T>(execution: Omit<Execution, 'ids'>, run: () => T): T {
  let outer = current
  current = { ...execution, ids: Object.create(null) }
  try {
    let result = run()
    assertSync(execution.command.name, result)
    return result
  } finally {
    current = outer
  }
}

/** Runs `cb` with a clock that is a year ahead. */
function later<T>(cb: () => T): T {
  let Now = globalThis.Date
  let ahead = () => Now.now() + 366 * 86_400_000 + 3_723_004
  globalThis.Date = class extends Now {
    constructor(...params: []) {
      super(...((params.length ? params : [ahead()]) as []))
    }
    static override now = ahead
  } as DateConstructor
  try {
    return cb()
  } finally {
    globalThis.Date = Now
  }
}

/** Cyrb53, a fast hash. It finds mistakes, it does not stop an attacker. */
function digest(text: string): string {
  let a = 0xdeadbeef
  let b = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    let code = text.charCodeAt(i)
    a = Math.imul(a ^ code, 2654435761)
    b = Math.imul(b ^ code, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507)
  a ^= Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507)
  b ^= Math.imul(a ^ (a >>> 13), 3266489909)
  return `${text.length}.${(4294967296 * (2097151 & b) + (a >>> 0)).toString(36)}`
}

/**
 * Makes actions shared: a call runs here at once and is kept as a command, and
 * the server runs the same action on its own state. The actions are extended in
 * place, so call them as before. Import the result on both sides.
 */
export function share(
  { atoms, actions, codec = JSON, check = false }: ShareOptions,
  name = 'shared',
): Shared {
  let read = () => {
    let values: Record<string, unknown> = {}
    for (let key in atoms) values[key] = atoms[key]!()
    return values
  }
  let write = (values: Record<string, unknown>) => {
    let outer = writing
    writing = atoms
    try {
      for (let key in atoms) {
        if (Object.hasOwn(values, key)) atoms[key]!.set(() => values[key])
      }
    } finally {
      writing = outer
    }
  }
  let encode = () => codec.stringify(read())

  /** A context of its own, where hooks and effects do not run. */
  let isolated = <T>(cb: () => T): T => {
    let frame = context.start()
    // `scheduled` is internal in core. It says that a flush is on its way, so a
    // server without `queueMicrotask` can run this too.
    Object.assign(frame.state, { pushQueue() {}, scheduled: true })
    return frame.run(cb)
  }

  let initial = () => isolated(encode)

  let replay: Shared['_']['replay'] = (state, commands, allow) =>
    isolated(() => {
      let failed: { id: string; error: unknown }[] = []
      write(codec.parse(state))
      for (let command of commands) {
        let before = read()
        let misused = false
        try {
          let params = codec.parse(command.params)
          execute({ command, codec, owner: atoms, replayed: true }, () => {
            misused = isPromise(allow?.(command.name, params))
            if (!misused) return actions[command.name]!(...params)
          })
        } catch (error) {
          write(before)
          failed.push({ id: command.id, error })
        }
        // A mistake in the server's code: no command may pay for it.
        if (misused) throw new TypeError('`allow` must be synchronous')
      }
      return { state: encode(), failed }
    })

  let begin = (base: string, revision: number): Journal => ({
    client: crypto.randomUUID(),
    last: null,
    revision,
    base,
    pending: [],
  })

  let journal = atom<Journal>(() => begin(initial(), 0), `${name}.journal`)

  let rebuild = () => {
    let { base, pending } = journal()
    let next = pending.length ? replay(base, pending).state : base
    if (next !== encode()) write(codec.parse(next))
  }

  for (let key in atoms) {
    atoms[key]!.extend(
      withMiddleware(
        (target) =>
          (next, ...params) => {
            if (
              params.length &&
              writing !== atoms &&
              current?.owner !== atoms
            ) {
              throw new Error(
                `"${target.name}" is shared, write it in a shared action`,
              )
            }
            return next(...params)
          },
        // Outside the atom's own frame: a rejected write leaves no error in it.
        'read',
      ),
    )
  }

  for (let key in actions) {
    actions[key]!.extend(
      withActionMiddleware(() => (next, ...params) => {
        if (current) {
          // Part of a command already, here or in a replay.
          if (current.owner === atoms) {
            let result = next(...params)
            assertSync(key, result)
            return result
          }
          throw new Error(
            `"${key}" belongs to another shared state than "${current.command.name}"`,
          )
        }

        let command: Command = {
          id: crypto.randomUUID(),
          name: key,
          params: codec.stringify(params),
          inputs: {},
        }
        // What runs here is what arrives there, so a lossy codec shows at once.
        let received: unknown[] = codec.parse(command.params)
        if (
          params.some(
            (param, i) =>
              typeof param === 'function' ||
              (param === undefined && received[i] !== undefined),
          )
        ) {
          throw new TypeError(
            `"${key}" got an argument that its codec cannot carry`,
          )
        }

        // The first read takes the base from the state before the action.
        journal()
        let before = read()
        let start = check ? encode() : ''
        try {
          let result = execute(
            { command, codec, owner: atoms, replayed: false },
            () => next(...received),
          )
          if (check) {
            let again = later(() => replay(start, [command]))
            if (again.failed[0]) throw again.failed[0].error
            if (again.state !== encode()) {
              throw new Error(
                `"${key}" gives another result when it runs again. Use uid() for ids and recorded() for what it reads.`,
              )
            }
          }
          journal.set((state) => ({
            ...state,
            pending: [...state.pending, command],
          }))
          return result
        } catch (error) {
          write(before)
          throw error
        }
      }),
    )
  }

  return {
    journal,
    refused: action((call: RefusedCall) => call, `${name}.refused`),
    drifted: action((names: string[]) => names, `${name}.drifted`),
    discard: action(() => {
      journal.set(({ base, revision }) => begin(base, revision))
      rebuild()
    }, `${name}.discard`),
    _: { actions, codec, initial, encode, rebuild, replay },
  }
}

/**
 * Keeps this context's copy in step with the server. Returns the action that
 * exchanges now: call it when the server may have news or may be back. New
 * commands call it by themselves. It rejects when the exchange fails. The
 * commands stay then, and the next call or the next command tries again.
 */
export function connect(shared: Shared, transport: Transport) {
  let { journal, refused, drifted, discard, _ } = shared
  let running: null | Promise<void> = null
  let queued: null | Promise<void> = null
  let stopped = false

  let exchange = async (): Promise<void> => {
    let { client, last, revision, base, pending: sent } = journal()
    let expected = sent.length ? _.encode() : base
    let answer = await wrap(
      transport({
        client,
        after: last,
        commands: sent,
        revision,
        digest: digest(expected),
      }),
    )
    if (stopped) return

    let now = journal()
    // Discarded, replaced or confirmed by another connection meanwhile.
    if (
      now.client !== client ||
      now.last !== last ||
      now.revision !== revision
    ) {
      return exchange()
    }

    if (answer.fork) {
      if (now.pending.length) {
        throw Object.assign(
          new Error('The server cannot tell which commands it already has'),
          { name: 'ForkError' },
        )
      }
      discard()
      return exchange()
    }

    journal.set({
      client,
      last: sent.at(-1)?.id ?? last,
      revision: answer.revision,
      base: answer.state ?? expected,
      pending: now.pending.slice(sent.length),
    })
    if (answer.state !== undefined) _.rebuild()

    for (let { id, reason } of answer.refused) {
      let { name, params } = sent.find((command) => command.id === id)!
      refused({ id, name, params: _.codec.parse(params), reason })
    }
    if (answer.drift) drifted(sent.map(({ name }) => name))
  }

  let start = (): Promise<void> => {
    queued = null
    // Stopped while this exchange waited for its turn.
    if (stopped) return Promise.resolve()
    return (running = exchange().finally(() => {
      running = null
    }))
  }

  let sync = action((): Promise<void> => {
    if (stopped) return Promise.resolve()
    if (!running) return start()
    // The caller knows something the running exchange may not: one more follows.
    return (queued ??= running.catch(() => {}).then(bind(start)))
  }, 'sync').extend(withAsync())
  let quietly = () => void sync().catch(() => {})

  _.rebuild()
  let unsubscribe = journal.subscribe(({ pending }) => {
    if (pending.length) quietly()
  })
  if (!running) quietly()

  return Object.assign(sync, {
    /** Ends the connection. An answer that comes later is ignored. */
    stop() {
      stopped = true
      unsubscribe()
    },
  })
}

export interface ReceiveOptions {
  /**
   * Rules only the server knows, and checks of the arguments. Runs before each
   * command, on the state the command will meet. Throw a `Refusal` to refuse
   * it. Synchronous: load what it needs before `receive`.
   */
  allow?: Allow
  /** Hears of errors in an action that are not a `Refusal`. */
  onError?: (error: unknown) => void
}

let isText = (value: unknown, max = Infinity): value is string =>
  typeof value === 'string' && value.length <= max

let isCommand = (value: any, names: object): value is Command =>
  isText(value?.id, 64) &&
  isText(value.name) &&
  Object.hasOwn(names, value.name) &&
  isText(value.params) &&
  typeof value.inputs === 'object' &&
  value.inputs !== null &&
  Object.values(value.inputs).every((input) => isText(input))

/**
 * The server's part: runs the commands it has not seen on its record. Pure, so
 * the application reads and stores the record in one transaction. `null` is a
 * state nobody changed yet. It throws on a malformed request and on an action
 * it does not know: nothing is stored then, and the client keeps its commands.
 */
export function receive(
  shared: Shared,
  record: ServerRecord | null,
  request: SyncRequest,
  { allow, onError }: ReceiveOptions = {},
): { record: ServerRecord; answer: SyncAnswer } {
  let { client, after, commands } = request
  if (
    !isText(client, 64) ||
    !(after === null || isText(after, 64)) ||
    !Array.isArray(commands) ||
    !commands.every((command) => isCommand(command, shared._.actions))
  ) {
    throw new TypeError('Malformed request or unknown action')
  }

  record ??= { revision: 0, state: shared._.initial(), clients: {} }
  let known = Object.hasOwn(record.clients, client)
    ? record.clients[client]!
    : { last: null, refused: [] }

  // A request continues the chain where one of its ids is the last known one.
  let taken = [after, ...commands.map(({ id }) => id)].lastIndexOf(known.last)
  if (taken === -1) return { record, answer: { fork: true } }

  let { revision, state } = record
  let upToDate = request.revision === revision
  // Told again while the client still asks about them: an answer can get lost.
  let refused = known.refused.filter(({ id }) =>
    commands.some((command) => command.id === id),
  )
  let fresh = commands.slice(taken)

  if (fresh.length) {
    let result = shared._.replay(state, fresh, allow)
    for (let { id, error } of result.failed) {
      let meant = error instanceof Refusal
      if (!meant) onError?.(error)
      refused.push({ id, reason: meant ? (error as Error).message : 'Failed' })
    }
    if (result.state !== state) revision++
    state = result.state
    record = {
      revision,
      state,
      clients: {
        ...record.clients,
        [client]: { last: fresh.at(-1)!.id, refused },
      },
    }
  }

  let same = digest(state) === request.digest
  return {
    record,
    answer: {
      revision,
      refused,
      ...(!same && { state }),
      ...(!same && upToDate && !refused.length && { drift: true as const }),
    },
  }
}
