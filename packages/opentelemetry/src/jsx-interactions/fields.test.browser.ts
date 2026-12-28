import { action, type Fn, log, notify } from '@reatom/core'
import { expect, test } from 'vitest'

import { reatomOpentelemetry } from '../reatomOpentelemetry.ts'
import { withWebAnalytics } from '../web-analytics/index.ts'
import { withWebForms } from '../web-events/index.ts'
import { withJsxInteractions } from './index.ts'

const jsxEvent = action(
  (name: string, event: Event, node: Node, callback: Fn) => {
    log.label(name, event, node)
    callback()
  },
  'jsx._event',
)

for (const fields of [true, false]) {
  test(
    'automatic JSX labels respect actual field coverage and privacy, fields=' +
      fields,
    () => {
      const otel = reatomOpentelemetry({
        name: 'fieldLabels' + fields,
        serviceName: 'shop',
        captureValues: false,
      }).extend(
        withWebAnalytics({ consent: true, navigation: 'manual' }),
        withWebForms({ fields }),
        withJsxInteractions(jsxEvent),
      )
      const form = document.createElement('form')
      form.setAttribute('data-analytics-form', 'order')
      form.innerHTML = `
      <input data-analytics-field="city">
      <input data-analytics-ignore data-analytics-field="ignored">
      <div data-analytics-ignore><input data-analytics-field="descendant"></div>
      <input type="password" data-analytics-field="confidential">
      <input autocomplete="one-time-code">
    `
      document.body.append(form)
      try {
        const expected: string[] = []
        const inputs = form.querySelectorAll('input')
        inputs.forEach((field, index) => {
          for (const type of ['focus', 'input', 'blur']) {
            const name = 'field' + index + '.' + type
            if (!index && !fields) expected.push(name)
            expected.push('manual')
            field.addEventListener(type, (event) => {
              jsxEvent(name, event, field, () => log.label('manual'))
            })
          }
          field.focus()
          field.dispatchEvent(new Event('input', { bubbles: true }))
          field.blur()
        })
        notify()
        const records = otel.records()
        const labels = records.filter(
          (record) => record.attributes['reatom.log.label'],
        )
        expect(
          labels.map((record) => record.attributes['reatom.log.label']),
        ).toEqual(expected)
        for (const record of labels.slice(-12)) {
          expect(record.attributes['interaction.name']).toBeUndefined()
          expect(record.attributes['interaction.id']).toBeUndefined()
        }
        const visits = records.filter(
          (record) =>
            record.type === 'log' && record.eventName === 'app.field_visit',
        )
        expect(visits).toHaveLength(fields ? 1 : 0)
        if (fields) expect(visits[0]?.attributes['field.name']).toBe('city')
      } finally {
        form.remove()
        otel.dispose()
      }
    },
  )
}
