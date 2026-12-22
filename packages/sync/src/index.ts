import {
  type Action,
  action,
  type Atom,
  atom,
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

export interface ShareOptions<
  Atoms extends Record<string, Atom<any>>,
  Actions extends Record<string, Action<any[], any>>,
> {
  /** The state that both sides hold. Only shared actions can write it. */
  atoms: Atoms
  /** The actions that travel, under the names the server accepts. */
  actions: Actions
  /** Carries arguments, inputs and state. JSON by default. */
  codec?: Codec
  /**
   * Runs every call twice and throws when the second result differs: the action
   * read something that is not recorded. For development.
   */
  check?: boolean
}

export interface Shared<
  Actions extends Record<string, Action<any[], any>> = Record<
    string,
    Action<any[], any>
  >,
> {
  actions: Actions
  journal: Atom<Journal>
  /** Called when the server refused a command. Follow it with `withCallHook`. */
  refused: Action<[name: string, params: unknown[], reason: string], string>
  /** Called when the server got another result than this client. */
  drifted: Action<[names: string[]], string[]>
  /** Drops the commands the server did not confirm and begins a new chain. */
  discard: Action<[], void>
  /** @internal */
  _: {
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

type Allow = (name: string, params: unknown[]) => void

/**
 * Throw it in a shared action when a rule forbids the call. The message reaches
 * the user.
 */
export class Refusal extends Error {
  override name = 'Refusal'
}

/**
 * The command that runs now. Shared actions are synchronous, so one variable is
 * enough.
 */
let current: null | { command: Command; codec: Codec; ids: number } = null
/** True while the library itself writes shared atoms. */
let writing = false

/**
 * A value the action reads from its surroundings: the date, the language, a
 * local atom. The device reads it once. Every later run of the same command,
 * here or on the server, gets that value.
 *
 * @example
 *   const day = recorded('today', () => new Date().toLocaleDateString('sv'))
 */
export function recorded<T>(name: string, read: () => T): T {
  if (!current) return read()
  let { command, codec } = current
  if (!Object.hasOwn(command.inputs, name)) {
    command.inputs[name] = codec.stringify(read())
  }
  return codec.parse(command.inputs[name]!)
}

/** A new id. In a shared action it is the same wherever the command runs. */
export function uid(): string {
  return current
    ? `${current.command.id}-${current.ids++}`
    : crypto.randomUUID()
}

function execute<T>(command: Command, codec: Codec, run: () => T): T {
  let outer = current
  current = { command, codec, ids: 0 }
  try {
    let result = run()
    if (typeof (result as any)?.then === 'function') {
      ;(result as any).then(undefined, () => {})
      throw new TypeError(`Shared action "${command.name}" must be synchronous`)
    }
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
  a =
    Math.imul(a ^ (a >>> 16), 2246822507) ^
    Math.imul(b ^ (b >>> 13), 3266489909)
  b =
    Math.imul(b ^ (b >>> 16), 2246822507) ^
    Math.imul(a ^ (a >>> 13), 3266489909)
  return `${text.length}.${(4294967296 * (2097151 & b) + (a >>> 0)).toString(36)}`
}

/**
 * Makes actions shared: a call runs here at once and is kept as a command, and
 * the server runs the same action on its own state. Import the result on both
 * sides.
 */
export function share<
  Atoms extends Record<string, Atom<any>>,
  Actions extends Record<string, Action<any[], any>>,
>(
  { atoms, actions, codec = JSON, check = false }: ShareOptions<Atoms, Actions>,
  name = 'shared',
): Shared<Actions> {
  type Values = Record<string, unknown>

  let read = (): Values => {
    let values: Values = {}
    for (let key in atoms) values[key] = atoms[key]!()
    return values
  }
  let write = (values: Values) => {
    writing = true
    try {
      for (let key in atoms) {
        if (Object.hasOwn(values, key)) atoms[key]!.set(() => values[key])
      }
    } finally {
      writing = false
    }
  }
  let encode = () => codec.stringify(read())

  /** A context of its own, where hooks and effects do not run. */
  let isolated = <T>(cb: () => T): T => {
    let frame = context.start()
    frame.state.pushQueue = () => {}
    return frame.run(cb)
  }

  let initial = () => isolated(encode)

  let replay: Shared['_']['replay'] = (state, commands, allow) =>
    isolated(() => {
      let failed: { id: string; error: unknown }[] = []
      write(codec.parse(state))
      for (let { ...command } of commands) {
        command.inputs = { ...command.inputs }
        let before = read()
        try {
          let params = codec.parse(command.params)
          execute(command, codec, () => {
            allow?.(command.name, params)
            return actions[command.name]!(...params)
          })
        } catch (error) {
          write(before)
          failed.push({ id: command.id, error })
        }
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
            if (params.length && !current && !writing) {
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
        // Part of a command already, here or in a replay.
        if (current) return next(...params)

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
            (p, i) =>
              (p === undefined) !== (received[i] === undefined) ||
              typeof p === 'function',
          )
        ) {
          throw new TypeError(
            `"${key}" got an argument that its codec cannot carry`,
          )
        }
        journal()
        let before = read()
        try {
          let was = check ? encode() : ''
          let result = execute(command, codec, () => next(...received))
          if (check) {
            let again = later(() => replay(was, [command]))
            if (again.failed[0]) throw again.failed[0].error
            if (again.state !== encode()) {
              throw new Error(
                `"${key}" gives another result when it runs again. Use uid() and recorded().`,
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
    actions,
    journal,
    refused: action(
      (_name: string, _params: unknown[], reason: string) => reason,
      `${name}.refused`,
    ),
    drifted: action((names: string[]) => names, `${name}.drifted`),
    discard: action(() => {
      journal.set(({ base, revision }) => begin(base, revision))
      rebuild()
    }, `${name}.discard`),
    _: { codec, initial, encode, rebuild, replay },
  }
}

/**
 * Keeps this context's copy in step with the server. Returns the action that
 * exchanges now: call it when the server may have news or may be back. New
 * commands call it by themselves. It rejects when the exchange fails, and the
 * commands stay.
 */
export function connect(shared: Shared<any>, transport: Transport) {
  let { journal, refused, drifted, discard, _ } = shared
  let running: null | Promise<void> = null
  let again = false

  let exchange = async () => {
    do {
      again = false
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
      let now = journal()
      // Discarded meanwhile.
      if (now.client !== client) continue

      if (answer.fork) {
        if (now.pending.length) {
          throw new Error(
            'The server cannot tell which commands it already has',
          )
        }
        discard()
        again = true
        continue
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
        refused(name, _.codec.parse(params), reason)
      }
      if (answer.drift) drifted(sent.map(({ name }) => name))
    } while (again || journal().pending.length)
  }

  let sync = action((): Promise<void> => {
    if (running) again = true
    else
      running = exchange().finally(() => {
        running = null
      })
    return running
  }, 'sync').extend(withAsync())

  _.rebuild()
  let stop = journal.subscribe(({ pending }) => {
    if (pending.length && !running) sync().catch(() => {})
  })
  if (!running) sync().catch(() => {})

  return Object.assign(sync, { stop })
}

export interface ReceiveOptions {
  /**
   * Rules only the server knows. Runs before each command, on the state the
   * command will meet. Throw a `Refusal` to refuse it.
   */
  allow?: Allow
  /** Hears of errors in an action that are not a `Refusal`. */
  onError?: (error: unknown) => void
}

let isText = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.length <= max

let isCommand = (value: any, names: object): value is Command =>
  isText(value?.id, 64) &&
  isText(value.name, 256) &&
  Object.hasOwn(names, value.name) &&
  isText(value.params, Infinity) &&
  typeof value.inputs === 'object' &&
  value.inputs !== null &&
  Object.values(value.inputs).every((input) => isText(input, Infinity))

/**
 * The server's part: runs the commands it has not seen on its record. Pure, so
 * the application reads and stores the record in one transaction. `null` is a
 * state nobody changed yet. It throws on a malformed request and on an action
 * it does not know: nothing is stored then, and the client keeps its commands.
 */
export function receive(
  shared: Shared<any>,
  record: ServerRecord | null,
  request: SyncRequest,
  { allow, onError }: ReceiveOptions = {},
): { record: ServerRecord; answer: SyncAnswer } {
  let { client, after, commands } = request
  if (
    !isText(client, 64) ||
    !(after === null || isText(after, 64)) ||
    !Array.isArray(commands) ||
    !commands.every((command) => isCommand(command, shared.actions))
  ) {
    throw new TypeError('Malformed request or unknown action')
  }

  record ??= { revision: 0, state: shared._.initial(), clients: {} }
  let known = Object.hasOwn(record.clients, client)
    ? record.clients[client]!
    : { last: null, refused: [] }

  let ids = [after, ...commands.map(({ id }) => id)]
  let taken = ids.lastIndexOf(known.last)
  if (taken === -1) return { record, answer: { fork: true } }

  let { revision, state } = record
  let upToDate = request.revision === revision
  // Told again while the client still asks about them: an answer can get lost.
  let refused = known.refused.filter(({ id }) => ids.indexOf(id, 1) !== -1)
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
