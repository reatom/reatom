import { afterEach, expect, test, vi } from 'vitest'

import { mintIdentityId } from './ids.ts'
import { createChildContext } from './traceContext.ts'

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

afterEach(() => {
  vi.unstubAllGlobals()
})

test('mintIdentityId uses crypto.randomUUID when available', () => {
  vi.stubGlobal('crypto', {
    randomUUID: () => 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
  })
  expect(mintIdentityId()).toBe('aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee')
})

test('mintIdentityId formats getRandomValues bytes as UUID v4', () => {
  const bytes = Uint8Array.from({ length: 16 }, (_, index) => index)
  vi.stubGlobal('crypto', {
    getRandomValues(target: Uint8Array) {
      target.set(bytes)
      return target
    },
  })
  expect(mintIdentityId()).toBe('00010203-0405-4607-8809-0a0b0c0d0e0f')
  expect(mintIdentityId()).toMatch(UUID_V4)
})

test('trace and span IDs prefer distinct UUIDs even if getRandomValues repeats', () => {
  const randomUUID = vi
    .fn()
    .mockReturnValueOnce('01234567-89ab-4cde-8fed-cba987654321')
    .mockReturnValueOnce('aaaa0000-0000-4000-8000-0123456789ab')
    .mockReturnValueOnce('bbbb0000-0000-4000-8000-0123456789ab')
  const getRandomValues = vi.fn((target: Uint8Array) => target.fill(1))
  vi.stubGlobal('crypto', { randomUUID, getRandomValues })
  const root = createChildContext()
  const child = createChildContext(root)
  expect(root.traceId).toBe('0123456789ab4cde8fedcba987654321')
  expect(root.spanId).toBe('aaaa0123456789ab')
  expect(child.traceId).toBe(root.traceId)
  expect(child.spanId).toBe('bbbb0123456789ab')
  expect(randomUUID).toHaveBeenCalledTimes(3)
  expect(getRandomValues).toHaveBeenCalledTimes(0)
})

test('in contexts without randomUUID, trace and span IDs use fallback UUIDs', () => {
  vi.stubGlobal('crypto', {
    getRandomValues(target: Uint8Array) {
      return target.fill(0xfa)
    },
  })
  expect(createChildContext()).toEqual({
    traceId: 'fafafafafafa4afabafafafafafafafa',
    spanId: 'fa'.repeat(8),
  })
})

test('invalid all-zero spans fail observation rather than leaking an invalid parent', () => {
  vi.stubGlobal('crypto', {
    randomUUID: () => '00000000-0000-4000-8000-000000000000',
  })
  expect(() => createChildContext()).toThrow()
})
