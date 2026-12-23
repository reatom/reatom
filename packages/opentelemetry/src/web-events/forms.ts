import { sensitive, type Field } from './field.ts'
import { capture, label, type Collector, type Track } from './dom.ts'

export interface WebFormsOptions {
  fields?: boolean
}

type Visit = {
  form: Element
  focus: number
  start: number
  first?: number
  inputs: number
  changed: boolean
  invalid: boolean
}

export const installForms = (
  track: Track,
  options: WebFormsOptions,
): Collector => {
  const covered = options.fields === false ? undefined : new WeakSet<Event>()
  const started = new WeakSet<Element>()
  const invalidForms = new WeakSet<Element>()
  const visits = new Map<Field, Visit>()
  const finish = (field: Field, reason: string) => {
    const visit = visits.get(field)
    if (!visit) return
    visits.delete(field)
    const name = label(field, 'field')
    const form = visit.form
    const formName = form && label(form, 'form')
    if (!name || !formName || sensitive(field)) return
    const duration = Math.round(performance.now() - visit.start)
    track('app.field_visit', {
      'form.name': formName,
      'field.name': name,
      'field.focus_time': visit.focus,
      'field.blur_time': Date.now(),
      'field.duration_ms': duration,
      ...(visit.first !== undefined && { 'field.first_input_ms': visit.first }),
      'field.input_count': visit.inputs,
      'field.changed': visit.changed,
      'field.invalid':
        visit.invalid ||
        !field.validity.valid ||
        field.getAttribute('aria-invalid') === 'true' ||
        field.hasAttribute('data-invalid'),
      'field.end_reason': reason,
    })
  }
  const off = capture(
    ['focus', 'blur', 'input', 'change', 'invalid', 'submit'],
    (event) => {
      const element = event.target
      if (!(element instanceof Element)) return
      const field =
        element instanceof HTMLInputElement ||
        element instanceof HTMLSelectElement ||
        element instanceof HTMLTextAreaElement
          ? element
          : undefined
      const form = field?.form || element.closest('[data-analytics-form]')
      const name = form && label(form, 'form')
      if (
        !form ||
        !name ||
        element.closest('[data-analytics-ignore]') ||
        (field && sensitive(field))
      )
        return
      const type = event.type
      if (type === 'blur') {
        if (field && visits.has(field)) {
          covered?.add(event)
          finish(field, field.isConnected ? 'blur' : 'removed')
        }
        return
      }
      if (!field && type !== 'submit') return
      if (!started.has(form)) {
        started.add(form)
        track('app.form_start', { 'form.name': name })
      }
      if (type === 'submit') {
        for (const current of visits.keys())
          if (current.form === form) finish(current, 'submit')
        track('app.form_submit', { 'form.name': name }, event)
        return
      }
      if (type === 'invalid' && !invalidForms.has(form)) {
        invalidForms.add(form)
        queueMicrotask(() => invalidForms.delete(form))
        track('app.form_invalid', { 'form.name': name })
      }
      if (!field || options.fields === false || !label(field, 'field')) return
      let visit = visits.get(field)
      if (!visit) {
        if (type === 'invalid') return
        visit = {
          form,
          focus: Date.now(),
          start: performance.now(),
          inputs: 0,
          changed: false,
          invalid: false,
        }
        visits.set(field, visit)
      }
      if (type === 'focus' || type === 'input') covered?.add(event)
      if (type === 'invalid') visit.invalid = true
      if (type === 'input' || type === 'change') {
        visit.first ??= Math.round(performance.now() - visit.start)
        if (type === 'input') visit.inputs++
        visit.changed = true
      }
    },
  )
  const observer =
    options.fields !== false && typeof MutationObserver !== 'undefined'
      ? new MutationObserver(() => {
          for (const field of visits.keys())
            if (!field.isConnected) finish(field, 'removed')
        })
      : undefined
  observer?.observe(document, { childList: true, subtree: true })
  return {
    covered,
    flush(reason) {
      for (const field of visits.keys()) finish(field, reason)
    },
    dispose() {
      off()
      observer?.disconnect()
      visits.clear()
    },
  }
}
