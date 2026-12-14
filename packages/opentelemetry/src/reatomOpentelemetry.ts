import { type Ext, EXTENSIONS, isAction, removeItem } from '@reatom/core'

import type {
  ReatomOpentelemetry,
  ReatomOpentelemetryInput,
} from './captureEngine.ts'
import { createCaptureEngine } from './captureEngine.ts'
import { installLogHooks } from './instanceLogHooks.ts'
import { isInternalUnit } from './internalName.ts'
import { isObserving, observe } from './observation.ts'
import { createRouteRootMachine } from './roots/route.ts'
import { createWithOTel } from './withOTel.ts'
export type {
  BrowserTelemetry,
  CreateTraceOptions,
  ManualSpan,
  OtelOptions,
  ReatomOpentelemetry,
  ReatomOpentelemetryInput,
  StartSpanOptions,
  TraceContext,
  ValueCaptureContext,
  ValueCaptureFactory,
} from './captureEngine.ts'
export { internalsOf } from './instanceInternals.ts'

/** Full automatic Reatom instrumentation, including actions, routes and LOG. */
export const reatomOpentelemetry = (
  input: ReatomOpentelemetryInput,
): ReatomOpentelemetry => {
  let tracing!: ReturnType<typeof createWithOTel>
  const instance = createCaptureEngine(input, {
    createTracing: (options) => (tracing = createWithOTel(options)),
    createRoutes: createRouteRootMachine,
    onLogInstance: installLogHooks,
    installGlobal(tracing, runtimeOptions, inScope) {
      const globalExt: Ext = (target) => {
        if (
          !inScope() ||
          isObserving() ||
          target.name === 'LOG' ||
          target.name === 'LOG.label' ||
          isInternalUnit(target)
        )
          return target
        const current = runtimeOptions()
        let next = isAction(target) ? tracing.auto(target, true) : target
        if (current.extend) {
          const extended = observe(() =>
            current.extend!(next, tracing.withOTel),
          )
          if (extended) next = extended
        }
        return next
      }
      EXTENSIONS.push(globalExt)
      return () => removeItem(EXTENSIONS, globalExt)
    },
  })
  return instance.extend(() => ({ withOTel: tracing.withOTel }))
}
