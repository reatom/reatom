import { expect, test } from 'vitest'
import {
  earlyWebAnalyticsScript,
  installEarlyWebAnalytics,
} from './installEarlyWebAnalytics.ts'

test('SSR and denied consent are inert', () => {
  expect(installEarlyWebAnalytics({ consent: true })()).toBeUndefined()
  expect(earlyWebAnalyticsScript({ consent: false })).toBe('')
  expect(earlyWebAnalyticsScript({ consent: 1 as any })).toBe('')
})

test('serialize only recognized primitive options', () => {
  const unexpected = {
    toJSON() {
      throw Error('unexpected serialization')
    },
  }
  expect(
    earlyWebAnalyticsScript({
      consent: true,
      navigationEvent: unexpected,
      errors: unexpected,
      extra: unexpected,
    } as any),
  ).toBe(earlyWebAnalyticsScript({ consent: true }))
})
