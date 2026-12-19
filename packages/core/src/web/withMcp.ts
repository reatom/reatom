import type { Action, Computed } from '../core'
import { isAction } from '../core'
import { abortVar, ReatomAbortController, wrap } from '../methods'
import type { Unsubscribe } from '../utils'
import { noop } from '../utils'

/** WebMCP metadata shared by the draft and Chromium registration APIs. */
export interface WithMcpOptions {
  /** Defaults to the action or atom name. */
  name?: string
  title?: string
  description: string
  /** JSON Schema for the single input object. Defaults to an object schema. */
  inputSchema?: object
  /** JSON Schema for the JSON-serializable result. */
  outputSchema?: object
  annotations?: {
    readOnlyHint?: boolean
    untrustedContentHint?: boolean
    consequentialHint?: boolean
    debugging?: boolean
  }
}

export interface McpExt {
  /**
   * Register in the current Reatom context and resolve to an unregister
   * function.
   */
  registerMcp(): Promise<Unsubscribe>
}

// Keep experimental browser types local so they don't conflict with lib.dom
// or polyfills. Some browsers expose a discovery-only document.modelContext.
interface McpRegistry {
  registerTool(
    tool: object,
    options: { signal: AbortSignal },
  ): void | Promise<void>
  unregisterTool?(name: string): void
}

let getRegistry = (host: object | undefined, key: string) => {
  let registry: McpRegistry | undefined = host && Reflect.get(host, key)
  return typeof registry?.registerTool === 'function' ? registry : undefined
}

/**
 * Give software access to the same actions a person performs in the UI. Attach
 * `withMcp` to the action shared by the UI and the tool. Keep validation,
 * permissions and state changes in that action so both entry points behave
 * consistently. Expose a read-only atom or computed for the resulting view.
 * Keep intermediate writes and private helpers internal.
 *
 * Call `registerMcp()` in the scope that owns the tool. Registration ends when
 * that scope aborts or you call the returned function. Registration errors
 * reject the promise. On the server and in unsupported browsers it resolves to
 * a no-op.
 *
 * The browser calls the action with one input object in the registration
 * context. Validate untrusted input in the action and return a
 * JSON-serializable value. Each call has its own abort scope. Atoms are read at
 * execution time.
 *
 * @example
 *   import { action, atom, withMcp } from '@reatom/core'
 *
 *   const score = atom(0, 'score')
 *   const addPoints = action(({ points }: { points: number }) => {
 *     if (!Number.isSafeInteger(points)) throw new Error('Invalid points')
 *     score.set((value) => value + points)
 *     return { score: score() }
 *   }, 'addPoints').extend(
 *     withMcp({
 *       description: 'Add points to the current score.',
 *       inputSchema: {
 *         type: 'object',
 *         properties: { points: { type: 'integer' } },
 *         required: ['points'],
 *       },
 *     }),
 *   )
 *   const unregister = await addPoints.registerMcp()
 *   // On unmount:
 *   unregister()
 *
 * @see https://webmachinelearning.github.io/webmcp/
 * @see https://developer.chrome.com/docs/ai/webmcp/updates
 */
export let withMcp =
  (options: WithMcpOptions) =>
  <Input extends object>(target: Action<[Input]> | Computed): McpExt => ({
    async registerMcp() {
      let manager = getRegistry(globalThis.window, 'toolManager')
      let registry =
        manager ??
        getRegistry(globalThis.document, 'modelContext') ??
        getRegistry(globalThis.navigator, 'modelContext')
      if (!registry) return noop

      let {
        name = target.name,
        inputSchema = { type: 'object' },
        outputSchema = {},
        ...meta
      } = options
      let properties = { ...meta, inputSchema, outputSchema }
      let { listenerController, unsubscribe } = abortVar.subscribe()
      let { signal } = listenerController

      let execute = wrap(
        async (input: Input, call?: { signal?: AbortSignal }) => {
          let active = call?.signal
            ? AbortSignal.any([signal, call.signal])
            : signal
          active.throwIfAborted()
          let controller = new ReatomAbortController(name)
          let cancel = () => controller.abort(active.reason)
          active.addEventListener('abort', cancel)
          try {
            return await abortVar.run(controller, () =>
              isAction(target) ? target(input) : target(),
            )
          } finally {
            active.removeEventListener('abort', cancel)
          }
        },
      )

      try {
        let tool = manager
          ? { name, execute, naturalLanguageProperties: properties }
          : { ...properties, name, execute }
        await registry.registerTool(tool, { signal })
      } catch (error) {
        unsubscribe()
        throw error
      }

      // Legacy registries ignore the signal. Only unregister a name we own.
      if (registry.unregisterTool) {
        let remove = () => registry.unregisterTool?.(name)
        if (signal.aborted) remove()
        else signal.addEventListener('abort', remove, { once: true })
      }

      return unsubscribe
    },
  })
