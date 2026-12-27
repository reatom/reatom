import { expect, test } from 'vitest'

import { analyticsLiteToOtlp, reatomAnalyticsLite } from './index.ts'
import { scrollDetails, webEvent } from './protocol.ts'

test('SSR is inert and server assigns resource and attribute names', async () => {
  await reatomAnalyticsLite({ endpoint: '/a', consent: true }).flush()
  const data = analyticsLiteToOtlp('[1,[[123,"/","c","service.name"]]]', 'site')
    .resourceLogs[0]!
  expect(data.resource.attributes).toEqual([
    { key: 'service.name', value: { stringValue: 'site' } },
  ])
  expect(data.scopeLogs[0]!.logRecords[0]).toMatchObject({
    timeUnixNano: '123000000',
    eventName: 'app.custom',
    attributes: [
      { key: 'event.name' },
      { key: 'url.path' },
      { key: 'app.event.name', value: { stringValue: 'service.name' } },
    ],
  })
})

test('rejects malformed, oversized and untrusted fields atomically', () => {
  const valid = [1, '/', 'f']
  for (const row of [
    [0, '/', 'f'],
    [1, '//bad', 'f'],
    [1, '/?token', 'f'],
    [1, '/', 'e', 1, 2, 10],
    [1, '/', 'e', 1, 1, 101],
    [1, '/', 'c', 'x'.repeat(65)],
    [1, '/', 'o', 'a@b'],
    [1, '/', 'd', '/file'],
    [1, '/', 'v', '', '', '', '', '', '', {}],
    [1, '/', 'f', { admin: true }],
    null,
    [1, '/', '__proto__'],
  ]) {
    expect(() =>
      analyticsLiteToOtlp(JSON.stringify([1, [valid, row]]), 'site'),
    ).toThrow()
  }
  for (const body of [
    '{',
    '[1,[]]',
    '[2,[[1,"/","f"]]]',
    JSON.stringify([1, Array(21).fill(valid)]),
    JSON.stringify([
      1,
      Array(20).fill([
        1,
        '/' + '界'.repeat(255),
        'v',
        'example.com',
        'x'.repeat(64),
        '',
        '',
        '',
        '',
      ]),
    ]),
  ]) {
    expect(() => analyticsLiteToOtlp(body, 'site')).toThrow()
  }
})

test('rejects invalid monitoring rows and extra fields', () => {
  for (const fields of [
    ['x', 'Error: secret'],
    ['x', 'window.error', 'stack'],
    ['w', 'CLS', -1, 'good'],
    ['w', 'CLS', 1, 'secret'],
    ['w', '__proto__', 1, 'poor'],
    ['n', 'navigate', 1, 2, null],
    ['n', 'other', 1, 1, 1],
    ['n', 'reload', 1.5, 1, 1],
    ['r', 'fetch', 999, 0],
    ['r', 'fetch', 1000, 600],
    ['r', 'fetch', 1, 400.5],
    ['r', 'secret', 1234, 200],
    ['r', 'img', 1000, 0, 'secret'],
  ])
    expect(() =>
      analyticsLiteToOtlp(
        JSON.stringify([
          1,
          [
            [1, '/', 'f'],
            [1, '/', ...fields],
          ],
        ]),
        'site',
      ),
    ).toThrow()
})

const visit = {
  'form.name': 'checkout',
  'field.name': 'country',
  'field.focus_time': 1000,
  'field.blur_time': 900, // The system clock may change during the visit.
  'field.duration_ms': 100,
  'field.first_input_ms': 20,
  'field.input_count': 1,
  'field.changed': true,
  'field.invalid': false,
  'field.end_reason': 'blur',
}

const decode = (...rows: unknown[][]) =>
  analyticsLiteToOtlp(
    JSON.stringify([1, rows.map((row) => [1234, '/cart', ...row])]),
    'site',
  ).resourceLogs[0]!.scopeLogs[0]!.logRecords

test('decodes shared collectors alongside original v1 rows', () => {
  const rows = decode(
    ['f'],
    ['e', 40, 20, 0],
    ['o', 'example.test'],
    ['d', 'pdf'],
    ['a', 'app.download', {}],
    ['a', 'app.outbound', { 'target.name': 'docs' }],
    ['a', 'app.click', { 'target.name': 'buy' }],
    ['a', 'app.impression', { 'target.name': 'banner' }],
    ...['app.form_start', 'app.form_submit', 'app.form_invalid'].map((name) => [
      'a',
      name,
      { 'form.name': 'checkout' },
    ]),
    ['a', 'app.field_visit', visit],
    [
      'a',
      'app.field_visit',
      {
        ...visit,
        'field.first_input_ms': undefined,
        'field.input_count': 0,
        'field.changed': false,
        'field.end_reason': 'hide',
      },
    ],
  )
  expect(rows.map((row) => row.eventName)).toEqual([
    'app.form_submit',
    'app.page.engagement',
    'app.outbound',
    'app.download',
    'app.download',
    'app.outbound',
    'app.click',
    'app.impression',
    'app.form_start',
    'app.form_submit',
    'app.form_invalid',
    'app.field_visit',
    'app.field_visit',
  ])
  expect(rows.at(-2)?.attributes).toContainEqual({
    key: 'field.changed',
    value: { boolValue: true },
  })
  expect(rows.at(-2)?.attributes).toContainEqual({
    key: 'field.invalid',
    value: { boolValue: false },
  })
  expect(rows.at(-2)?.attributes).toContainEqual({
    key: 'field.first_input_ms',
    value: { intValue: '20' },
  })
  expect(
    rows.at(-1)?.attributes.some((a) => a.key === 'field.first_input_ms'),
  ).toBe(false)
})

test('encodes scroll arrays as OTLP AnyValues, preserving empty arrays and fractional thresholds', () => {
  const [deep, short] = decode(
    ['e', 10, 1, 80, true, [25, 55.5], [30, 30]],
    ['e', 5, 0, 0, false, [], []],
  )
  expect(deep?.attributes.slice(-3)).toEqual([
    { key: 'app.engagement.scrollable', value: { boolValue: true } },
    {
      key: 'app.engagement.scroll_thresholds',
      value: {
        arrayValue: { values: [{ intValue: '25' }, { doubleValue: 55.5 }] },
      },
    },
    {
      key: 'app.engagement.scroll_threshold_ms',
      value: {
        arrayValue: { values: [{ intValue: '30' }, { intValue: '30' }] },
      },
    },
  ])
  expect(short?.attributes.at(-1)?.value).toEqual({
    arrayValue: { values: [] },
  })
})

test('rejects every batch containing unknown attributes, raw form values or invalid visit metadata', () => {
  for (const row of [
    ['a', 'app.click', {}],
    ['a', 'app.click', { 'target.name': 'x@y.test' }],
    ['a', 'app.click', { 'target.name': 'ok', href: '/private' }],
    ['a', 'app.impression', { 'target.name': 'x'.repeat(65) }],
    ['a', 'app.form_start', { 'target.name': 'wrong' }],
    ['a', 'app.outbound', []],
    ['a', 'app.download', { 'file.name': 'secret.pdf' }],
    ['a', 'app.form_submit', { 'form.name': 'cart' }, 'extra'],
    ['a', 'app.custom', {}],
    ['a', '__proto__', {}],
    ['a', 'app.download', { ['__proto__']: 'secret' }],
    ...[
      { 'field.value': 'private' },
      { 'field.duration_ms': -1 },
      { 'field.input_count': 1.2 },
      { 'field.first_input_ms': 101 },
      { 'field.focus_time': null },
      { 'field.blur_time': '1000' },
      { 'field.end_reason': 'private' },
      { 'field.invalid': 'false' },
      { 'field.changed': 0 },
      { 'field.name': 'a@b.test' },
      { 'field.name': undefined, 'field.value': 'injected' },
    ].map((fields) => ['a', 'app.field_visit', { ...visit, ...fields }]),
  ])
    expect(() => decode(['f'], row)).toThrow(TypeError)
})

test('rejects malformed, unordered and unbounded scroll details', () => {
  const tooMany = Array.from({ length: 101 }, (_, i) => (i + 1) / 2)
  for (const details of [
    [true],
    [true, [], [], []],
    [1, [], []],
    [true, null, []],
    [true, [], [1]],
    [true, [0], [0]],
    [true, [51], [1]],
    [true, [25, 25], [1, 1]],
    [true, [10, 20], [2, 1]],
    [true, [10], [-1]],
    [true, [10], [1.5]],
    [true, ['10'], [1]],
    [true, [10], ['1']],
    [true, tooMany, tooMany.map(() => 0)],
  ])
    expect(() => decode(['e', 10, 5, 50, ...details])).toThrow(TypeError)
})

test('the client projects collector fields without forwarding private text or extra attributes', () => {
  const row = webEvent('app.field_visit', visit)
  expect(row).toEqual(['a', 'app.field_visit', visit])
  expect(decode(row!)[0]?.eventName).toBe('app.field_visit')
  for (const extra of [
    { 'field.value': 'private' },
    { 'field.name': 'test@example.invalid' },
    { 'field.input_count': 'password' },
    { 'field.end_reason': 'private' },
    { 'field.text': 123 },
    { 'field.changed': { value: 'private' } },
  ])
    expect(webEvent('app.field_visit', { ...visit, ...extra })).toBeUndefined()
  const attrs = {
    'app.engagement.scrollable': true,
    'app.engagement.scroll_thresholds': [25],
    'app.engagement.scroll_threshold_ms': [10],
    private: 'not exported',
  }
  expect(scrollDetails(attrs)).toEqual([true, [25], [10]])
  expect(
    scrollDetails({
      ...attrs,
      'app.engagement.scroll_threshold_ms': ['private'],
    }),
  ).toBeUndefined()
})
