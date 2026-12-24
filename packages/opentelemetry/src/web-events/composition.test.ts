// @vitest-environment jsdom
import { expect, test } from 'vitest'

import { reatomAnalyticsLite } from '../lite/client.ts'
import { reatomTestTelemetry } from '../test-helpers.ts'
import { withWebAnalytics } from '../web-analytics/index.ts'
import { withWebClicks, withWebEvents, withWebForms } from './index.ts'

test('a late conflict in the group cannot partially install other collectors', () => {
  const lite = reatomAnalyticsLite({ endpoint: '/events' }).extend(
    withWebForms(),
  )
  const full = reatomTestTelemetry({ name: 'group', endpoint: null }).extend(
    withWebAnalytics(),
    withWebForms(),
  )
  try {
    expect(() => lite.extend(withWebEvents())).toThrow(/webForms/)
    expect(() => full.extend(withWebEvents())).toThrow(/webForms/)
    expect(lite.extend(withWebClicks()).webClicks()).toBe(true)
    expect(full.extend(withWebClicks()).webClicks()).toBe(true)
  } finally {
    lite.dispose()
    full.dispose()
  }
})

test('one group can extend both clients with independent controls', () => {
  const group = withWebEvents({ forms: false, impressions: false })
  const lite = reatomAnalyticsLite({ endpoint: '/events' }).extend(group)
  const full = reatomTestTelemetry({ name: 'controls', endpoint: null }).extend(
    withWebAnalytics(),
    group,
  )
  try {
    lite.webClicks.setFalse()
    full.webScroll.setFalse()
    expect(lite.webScroll()).toBe(true)
    expect(full.webClicks()).toBe(true)
    expect(lite.extend(withWebForms()).webForms()).toBe(true)
    expect(full.extend(withWebForms()).webForms()).toBe(true)
  } finally {
    lite.dispose()
    full.dispose()
  }
})
