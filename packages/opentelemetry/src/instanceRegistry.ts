import { isDevelopment } from './devWarnings.ts'
import { OTEL } from './diag.ts'

export const OTEL_INSTANCES_KEY = Symbol.for('reatom.opentelemetry.instances')

export type LogEmission = {
  kind: 'log' | 'label'
  params: readonly unknown[]
  payload: unknown
  stateName?: string
}

export type RegisteredInstance = {
  name: string
  owner?: object
  creationSite: Error
  dispose: () => void
  emitLog?: (emission: LogEmission) => void
}

const ROOTS = Symbol.for('reatom.opentelemetry.rootInstances')
type Registry = Map<string, RegisteredInstance>

type RegistryHolder = typeof globalThis & {
  [ROOTS]?: WeakMap<object, Registry>
  [OTEL_INSTANCES_KEY]?: Map<string, RegisteredInstance>
}

export const rootInstances = (root: object) =>
  (globalThis as RegistryHolder)[ROOTS]?.get(root)

export const getInstanceRegistry = (owner?: object): Registry => {
  const holder = globalThis as RegistryHolder
  if (owner) {
    const roots = (holder[ROOTS] ??= new WeakMap())
    let registry = roots.get(owner)
    if (!registry) roots.set(owner, (registry = new Map()))
    return registry
  }
  return (holder[OTEL_INSTANCES_KEY] ??= new Map())
}

export const registerInstance = (
  entry: RegisteredInstance,
  onDuplicate: 'throw' | 'replace' = 'throw',
) => {
  const registry = getInstanceRegistry(entry.owner)
  const existing = registry.get(entry.name)
  if (existing) {
    if (onDuplicate !== 'replace')
      throw new Error(`${OTEL}duplicate instance "${entry.name}"`)
    if (isDevelopment()) {
      console.warn(
        `${OTEL}duplicate instance "${entry.name}"`,
        existing.creationSite,
        entry.creationSite,
      )
    }
    existing.dispose()
  }
  registry.set(entry.name, entry)
}

export const unregisterInstance = (entry: RegisteredInstance) => {
  const registry = getInstanceRegistry(entry.owner)
  if (registry.get(entry.name) === entry) registry.delete(entry.name)
}
