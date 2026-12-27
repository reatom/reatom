import {
  type Action,
  bind,
  type BooleanAtom,
  type Ext,
  type Fn,
  isAbort,
  top,
  withActionMiddleware,
} from '@reatom/core'

import { browserCaptureOf } from '../browserCapture.ts'
import type { BrowserTelemetry } from '../captureEngine.ts'
import { featureControl } from '../feature.ts'
import { mintIdentityId } from '../ids.ts'
import { getInstanceRegistry, rootInstances } from '../instanceRegistry.ts'
import { fieldEvents, interactionId, skipFieldLabel } from '../interaction.ts'
import { observe } from '../observation.ts'
import type { OtlpAttrValue } from '../toOtlpValue.ts'
import { isUntracedRoot } from '../untracedRoots.ts'
import { analyticsLifecycle } from '../web-analytics/hooks.ts'
import { causeOf, targetOf } from '../web-events/dom.ts'
import { privateTarget } from '../web-events/field.ts'

type Finish = (outcome: 'success' | 'error' | 'aborted') => void
type Start = (...params: any[]) => Finish | void
// Action middleware is permanent. Keep one dispatcher per action, with removable listeners.
const listeners = new WeakMap<Action, Set<Start>>()
const listen = (target: Action, otel: BrowserTelemetry, start: Start) => {
  let hooks = listeners.get(target)
  if (!hooks) {
    const installed = new Set<Start>()
    hooks = installed
    listeners.set(target, installed)
    target.extend(
      withActionMiddleware(() => (next, ...args) => {
        let finishes: Finish[] | undefined
        for (const hook of installed) {
          const finish = observe(() => hook(...args))
          if (finish) (finishes ??= []).push(finish)
        }
        const result = next(...args)
        if (finishes && result instanceof Promise) {
          const callbacks = finishes
          const done = bind((outcome: Parameters<Finish>[0]) => {
            for (const finish of callbacks) observe(() => finish(outcome))
          })
          result.then(
            () => done('success'),
            (error: unknown) => done(isAbort(error) ? 'aborted' : 'error'),
          )
        }
        return result
      }),
    )
  }
  const hook: Start = (...args) => {
    const name = otel.instanceName
    if (
      !isUntracedRoot() &&
      (rootInstances(top().root)?.get(name)?.dispose === otel.dispose ||
        getInstanceRegistry().get(name)?.dispose === otel.dispose)
    )
      return start(...args)
  }
  hooks.add(hook)
  return () => hooks.delete(hook)
}

export const withJsxInteractions =
  (
    jsxEvent: Action<[string, Event, Node, Fn]>,
  ): Ext<BrowserTelemetry, { jsxInteractions: BooleanAtom }> =>
  (otel) => ({
    jsxInteractions: featureControl(otel, 'jsxInteractions', () => {
      const labels = new WeakMap<object, unknown[]>()
      skipFieldLabel.set(otel, ({ params }) => {
        const caller = top().pubs[0]
        if (!caller) return false
        const expected = labels.get(caller)
        if (
          !expected ||
          params.length !== 3 ||
          !expected.every((arg, i) => arg === params[i])
        )
          return false
        return labels.delete(caller)
      })
      const off = listen(
        jsxEvent,
        otel,
        (name: string, event: Event, node: Node) => {
          const type = event.type
          const kinds = /^(submit|reset|invalid)$/.test(type)
            ? [type, 'form', 'form_' + type]
            : /^(focus|blur|input|change)$/.test(type)
              ? [type, 'field', 'field_visit', 'form']
              : [type]
          const ignored =
            privateTarget(node, ...kinds) ||
            privateTarget(targetOf(event), ...kinds)
          if (
            !/\._/.test(name) &&
            (ignored || fieldEvents.get(otel)?.has(event))
          )
            labels.set(top(), [name, event, node])
          if (ignored) return
          otel.attributesVar.set({
            ...otel.attributesVar.get(),
            'interaction.id': interactionId(otel, causeOf(event)),
            'interaction.name': name,
          })
        },
      )
      return {
        dispose() {
          off()
          skipFieldLabel.delete(otel)
        },
      }
    }),
  })

type Attributes = Record<string, OtlpAttrValue>
type Analytics = BrowserTelemetry & {
  analytics: { track(name: string, attrs: Attributes): void }
}
type AsyncAction = Action<any[], Promise<unknown>>

/** One attempt per reatomForm.submit call. No field values or error messages. */
export const withFormAnalytics =
  (
    form: { submit: AsyncAction; validation: { trigger: AsyncAction } },
    name: string,
  ): Ext<Analytics, Analytics> =>
  (otel) => {
    let active = true
    const lifecycle = analyticsLifecycle(otel)
    const attempts = new WeakMap<
      object,
      { valid: boolean; attrs: Attributes; view?: string }
    >()
    const submit = listen(form.submit, otel, () => {
      const inherited = otel.attributesVar.get()
      const attrs: Attributes = {
        'form.name': name,
        'form.attempt.id': mintIdentityId(),
      }
      for (const key of ['interaction.id', 'interaction.name']) {
        if (inherited?.[key]) attrs[key] = inherited[key]
      }
      const attempt = { valid: false, attrs, view: lifecycle.id }
      attempts.set(top(), attempt)
      otel.attributesVar.set({ ...inherited, ...attrs })
      return (outcome) => {
        if (active && lifecycle.id === attempt.view)
          otel.analytics.track('app.form_outcome', {
            ...attrs,
            'form.outcome':
              outcome === 'error' && !attempt.valid ? 'invalid' : outcome,
          })
      }
    })
    const validation = listen(form.validation.trigger, otel, () => {
      const caller = top().pubs[0]
      const attempt = caller && attempts.get(caller)
      if (!attempt) return
      attempts.delete(caller)
      otel.analytics.track('app.form_validation', attempt.attrs)
      return (outcome) => {
        if (!active || lifecycle.id !== attempt.view) return
        attempt.valid = outcome === 'success'
        if (attempt.valid)
          otel.analytics.track('app.form_submit_start', attempt.attrs)
      }
    })
    browserCaptureOf(otel)!.attach(() => {
      active = false
      submit()
      validation()
    })
    return otel
  }
