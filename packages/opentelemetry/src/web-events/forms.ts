import { sensitive, type Field } from './field.ts'
import {
  capture,
  ignored,
  label,
  linkForm,
  selector,
  targetOf,
  type Collector,
  type Track,
} from './dom.ts'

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
  const dirty = new Set<Element>()
  const visits = new Map<Field, Visit>()
  const finish = (field: Field, reason: string) => {
    const visit = visits.get(field)
    if (!visit) return
    visits.delete(field)
    const name = label(field, 'field')
    const form = visit.form
    const formName = label(form, 'form')
    if (
      !name ||
      !formName ||
      sensitive(field) ||
      ignored(field, 'field', 'field_visit', 'form') ||
      ignored(form, 'form', 'field', 'field_visit')
    )
      return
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
  const abandon = (form: Element) => {
    const name = label(form, 'form')
    if (dirty.delete(form) && name && !ignored(form, 'form', 'form_abandon'))
      track('app.form_abandon', { 'form.name': name })
  }
  const shadow = new WeakSet<ShadowRoot>()
  const controller = new AbortController()
  const listen = (event: Event) => {
    const element = targetOf(event)
    if (!(element instanceof Element)) return
    // The first composed interaction reveals the root. Native submit,
    // invalid, change and reset events do not cross a shadow boundary.
    const root = element.getRootNode()
    if (root instanceof ShadowRoot && !shadow.has(root)) {
      shadow.add(root)
      for (const type of ['change', 'invalid', 'submit', 'reset'])
        root.addEventListener(
          type,
          (ev) => {
            if (!ev.composedPath().includes(document)) listen(ev)
          },
          { capture: true, signal: controller.signal },
        )
    }
    const type = event.type
    if (type === 'click') {
      const button = element.closest<HTMLButtonElement | HTMLInputElement>(
        'button,input',
      )
      if (
        button?.form &&
        (button.type === 'submit' ||
          button.type === 'image' ||
          button.type === 'reset') &&
        !ignored(button, 'click')
      )
        linkForm(event, button, button.form)
      return
    }
    const field =
      element instanceof HTMLInputElement ||
      element instanceof HTMLSelectElement ||
      element instanceof HTMLTextAreaElement
        ? element
        : undefined
    const form = field?.form || element.closest('form,' + selector('form'))
    if (!form) return
    const name = label(form, 'form')
    const submitter = (event as SubmitEvent).submitter
    if (
      !name ||
      ignored(element, type, 'form', 'form_' + type) ||
      (field && ignored(form, 'form')) ||
      (submitter && ignored(submitter, 'submit', 'form_submit', 'form'))
    ) {
      if (field && type === 'blur') visits.delete(field)
      if (type === 'submit' || type === 'reset') dirty.delete(form)
      return
    }
    linkForm(event, submitter ?? element, form)
    if (type === 'blur') {
      if (field && visits.has(field)) {
        covered?.add(event)
        finish(field, field.isConnected ? 'blur' : 'removed')
      }
      return
    }
    if (type === 'reset') {
      for (const [field, visit] of visits)
        if (visit.form === form) visits.delete(field)
      dirty.delete(form)
      started.delete(form)
      track('app.form_reset', { 'form.name': name }, event)
      return
    }
    if (!field && type !== 'submit') return
    if (
      field &&
      type !== 'invalid' &&
      (sensitive(field) || ignored(field, 'field', 'field_visit'))
    )
      return
    if (
      !started.has(form) &&
      !ignored(form, 'form_start') &&
      !ignored(submitter ?? element, 'form_start')
    ) {
      started.add(form)
      track('app.form_start', { 'form.name': name }, event)
    }
    if (type === 'submit') {
      for (const [current, visit] of visits)
        if (visit.form === form) finish(current, 'submit')
      dirty.delete(form)
      track('app.form_submit', { 'form.name': name }, event)
      return
    }
    if (type === 'invalid' && !invalidForms.has(form)) {
      invalidForms.add(form)
      queueMicrotask(() => invalidForms.delete(form))
      track('app.form_invalid', { 'form.name': name }, event)
    }
    if (type === 'input' || type === 'change') dirty.add(form)
    if (
      !field ||
      !covered ||
      !label(field, 'field') ||
      (type === 'invalid' && sensitive(field))
    )
      return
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
    if (type === 'focus' || type === 'input') covered.add(event)
    if (type === 'invalid') visit.invalid = true
    if (type === 'input' || type === 'change') {
      visit.first ??= Math.round(performance.now() - visit.start)
      if (type === 'input') visit.inputs++
      visit.changed = true
    }
  }
  const off = capture(
    ['focus', 'blur', 'input', 'change', 'invalid', 'submit', 'reset', 'click'],
    listen,
  )
  const observer =
    typeof MutationObserver !== 'undefined'
      ? new MutationObserver(() => {
          for (const field of visits.keys())
            if (!field.isConnected) finish(field, 'removed')
          for (const form of dirty) if (!form.isConnected) abandon(form)
        })
      : undefined
  observer?.observe(document, { childList: true, subtree: true })
  return {
    covered,
    flush(reason) {
      for (const field of visits.keys()) finish(field, reason)
      if (reason === 'navigation') for (const form of dirty) abandon(form)
    },
    dispose() {
      off()
      observer?.disconnect()
      controller.abort()
      visits.clear()
      dirty.clear()
    },
  }
}
