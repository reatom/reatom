import { atom } from '@reatom/core'
import { expect, test, vi } from 'vitest'
import { reatomTestTelemetry } from '../test-helpers.ts'
import { withWebAnalytics } from '../web-analytics/index.ts'
import { withWebAnalyticsPreset, withWebClicks, withWebForms } from './index.ts'
import { installImpressions } from './impressions.ts'
import { installForms } from './forms.ts'
import { installClicks } from './clicks.ts'
import { installScroll } from './scroll.ts'

test('delegated clicks, consent, independent controls and form visits', async () => {
  const consent = atom(false, 'allowed')
  const otel = reatomTestTelemetry({ name: 'events', endpoint: null }).extend(
    withWebAnalytics({ consent, navigation: 'manual' }),
    withWebClicks(),
    withWebForms(),
  )
  const form = document.createElement('form')
  form.setAttribute('data-analytics-form', 'contact')
  form.innerHTML = `
    <button type="button" data-analytics-click="buy"><span>secret</span></button>
    <input data-analytics-field="city">
    <input data-analytics-field="code" autocomplete="one-time-code">
    <input data-analytics-field="address" type="email">
    <input data-analytics-field="contact" type="tel">
    <a href="https://example.org/private.pdf?secret" data-analytics-click="read"></a>
  `
  document.body.append(form)
  const click = () => form.querySelector('span')!.click()
  const records = (name: string) =>
    otel
      .records()
      .filter(
        (record) => record.type === 'log' && record.eventName === 'app.' + name,
      )
      .map((record) => record.attributes)
  try {
    click()
    expect(records('click')).toHaveLength(0)
    consent.set(true)
    click()
    expect(records('click')).toMatchObject([
      { 'target.name': 'buy', 'interaction.id': expect.any(String) },
    ])
    const anchor = form.querySelector('a')!
    anchor.onclick = (e) => e.preventDefault()
    anchor.click()
    anchor.href = 'https://example.org/private'
    anchor.click()
    expect(records('download')).toHaveLength(1)
    expect(records('outbound')).toHaveLength(1)
    otel.webClicks.setFalse()
    click()
    expect(records('click')).toHaveLength(1)
    const field = form.querySelector('input')!
    field.focus()
    field.value = 'secret'
    field.dispatchEvent(new Event('input'))
    field.dispatchEvent(new Event('change'))
    field.dispatchEvent(new Event('invalid'))
    field.blur()
    for (const sensitive of Array.from(form.querySelectorAll('input')).slice(
      1,
    )) {
      sensitive.focus()
      sensitive.dispatchEvent(new Event('input'))
      sensitive.blur()
    }
    form.dispatchEvent(new Event('submit'))
    expect(records('form_start')).toHaveLength(1)
    expect(records('form_invalid')).toHaveLength(1)
    expect(records('form_submit')).toHaveLength(1)
    expect(records('field_visit')).toMatchObject([
      {
        'form.name': 'contact',
        'field.name': 'city',
        'field.input_count': 1,
        'field.changed': true,
        'field.invalid': true,
        'field.end_reason': 'blur',
        'field.duration_ms': expect.any(Number),
        'field.first_input_ms': expect.any(Number),
      },
    ])
    field.dispatchEvent(new Event('input'))
    field.remove()
    await Promise.resolve()
    expect(records('field_visit')[1]?.['field.end_reason']).toBe('removed')
    form.append(field)
    field.focus()
    otel.analytics.pageView()
    expect(records('field_visit')[2]?.['field.end_reason']).toBe('navigation')
    field.dispatchEvent(new Event('input'))
    consent.set(false)
    field.blur()
    expect(records('field_visit')).toHaveLength(3)
    expect(JSON.stringify(otel.records()).includes('secret')).toBe(false)
  } finally {
    form.remove()
    otel.dispose()
  }
})

test('preset omits disabled collectors', () => {
  const otel = reatomTestTelemetry({ name: 'preset', endpoint: null }).extend(
    withWebAnalyticsPreset({
      consent: true,
      navigation: 'manual',
      forms: false,
      impressions: false,
    }),
  )
  try {
    expect(otel.webForms).toBeUndefined()
    expect(otel.webClicks?.()).toBe(true)
    expect(otel.webScroll?.()).toBe(true)
  } finally {
    otel.dispose()
  }
})

test('scroll ignores restoration, captures first crossing times and samples scrollend', () => {
  const page = document.scrollingElement!
  const height = vi.spyOn(page, 'scrollHeight', 'get').mockReturnValue(2500)
  vi.spyOn(page, 'clientHeight', 'get').mockReturnValue(500)
  const top = vi.spyOn(page, 'scrollTop', 'get').mockReturnValue(1900)
  const clock = vi.spyOn(performance, 'now').mockReturnValue(100)
  const scroll = installScroll(vi.fn(), {})
  try {
    const attrs = {}
    window.dispatchEvent(new Event('scroll'))
    window.dispatchEvent(new Event('scrollend'))
    scroll.engagement!(attrs)
    expect(attrs).toMatchObject({
      'app.engagement.scrollable': true,
      'app.engagement.scroll_max_pct': 0,
      'app.engagement.scroll_thresholds': [],
    })
    window.dispatchEvent(new Event('wheel'))
    clock.mockReturnValue(120)
    top.mockReturnValue(1000)
    window.dispatchEvent(new Event('scroll'))
    clock.mockReturnValue(150)
    top.mockReturnValue(1500)
    window.dispatchEvent(new Event('scrollend'))
    top.mockReturnValue(0)
    window.dispatchEvent(new Event('scroll'))
    scroll.engagement!(attrs)
    expect(attrs).toMatchObject({
      'app.engagement.scroll_max_pct': 75,
      'app.engagement.scroll_thresholds': [25, 50, 75],
      'app.engagement.scroll_threshold_ms': [20, 20, 50],
    })
    height.mockReturnValue(400)
    const short = installScroll(vi.fn(), {})
    try {
      short.engagement!(attrs)
      expect(attrs).toMatchObject({
        'app.engagement.scrollable': false,
        'app.engagement.scroll_max_pct': 0,
        'app.engagement.scroll_thresholds': [],
      })
    } finally {
      short.dispose()
    }
  } finally {
    scroll.dispose()
    vi.restoreAllMocks()
  }
})

test('dynamic impressions require sustained visibility and fire once per view', async () => {
  let intersect!: (ratio: number) => void
  const node = document.createElement('div')
  node.setAttribute('data-analytics-impression', 'pricing')
  const observe = vi.fn()
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(
        callback: (entries: Partial<IntersectionObserverEntry>[]) => void,
      ) {
        intersect = (ratio) =>
          callback([
            { target: node, isIntersecting: true, intersectionRatio: ratio },
          ])
      }
      observe = observe
      unobserve() {}
      disconnect() {}
    },
  )
  vi.useFakeTimers()
  const track = vi.fn()
  const impressions = installImpressions(track, {})
  try {
    document.body.append(node)
    await Promise.resolve()
    expect(observe).toHaveBeenCalledWith(node)
    intersect(0.5)
    vi.advanceTimersByTime(999)
    intersect(0.4)
    vi.advanceTimersByTime(1000)
    expect(track).toHaveBeenCalledTimes(0)
    intersect(1)
    vi.advanceTimersByTime(1000)
    intersect(1)
    vi.advanceTimersByTime(1000)
    expect(track).toHaveBeenCalledTimes(1)
  } finally {
    impressions.dispose()
    node.remove()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  }
})

test('one click per label activation, unsafe names and ignored descendants are skipped', () => {
  const label = document.createElement('label')
  label.innerHTML = '<input type="checkbox">'
  document.body.append(label)
  const track = vi.fn()
  const clicks = installClicks(track, {})
  try {
    label.setAttribute('data-analytics-click', 'newsletter')
    label.click()
    expect(track).toHaveBeenCalledTimes(1)
    const privateField = label.querySelector('input')!
    privateField.type = 'password'
    privateField.click()
    expect(track).toHaveBeenCalledTimes(1)
    privateField.type = 'checkbox'
    label.setAttribute('data-analytics-click', 'example@mail.test')
    label.click()
    label.setAttribute('data-analytics-click', 'newsletter')
    label.setAttribute('data-analytics-ignore', '')
    label.click()
    expect(track).toHaveBeenCalledTimes(1)
  } finally {
    clicks.dispose()
    label.remove()
  }
})

test('field durations use the monotonic clock across wall clock adjustments', () => {
  const form = document.createElement('form')
  form.setAttribute('data-analytics-form', 'contact')
  const field = document.createElement('input')
  field.setAttribute('data-analytics-field', 'city')
  form.append(field)
  document.body.append(form)
  const track = vi.fn()
  const collector = installForms(track, {})
  const wall = vi.spyOn(Date, 'now').mockReturnValue(1000)
  const clock = vi.spyOn(performance, 'now').mockReturnValue(50)
  try {
    field.focus()
    clock.mockReturnValue(75)
    field.dispatchEvent(new Event('input'))
    wall.mockReturnValue(900)
    clock.mockReturnValue(150)
    field.blur()
    expect(track).toHaveBeenLastCalledWith(
      'app.field_visit',
      expect.objectContaining({
        'field.focus_time': 1000,
        'field.blur_time': 900,
        'field.duration_ms': 100,
        'field.first_input_ms': 25,
      }),
    )
  } finally {
    collector.dispose()
    form.remove()
    vi.restoreAllMocks()
  }
})
