import { createCtx } from '@reatom/core'
import { describe, test, expect, vi } from 'vitest'
import { reatomRecord } from './reatomRecord'

describe('reatomRecord', () => {
  test('should manage record state correctly', () => {
    const ctx = createCtx()
    const person = reatomRecord({
      civis: true,
      paterfamilias: true,
      servus: false,
      vir: true,
      coniugium: false,
      senator: true,
    })

    person.merge(ctx, {
      civis: false,
      servus: true,
      senator: false,
    })

    expect(ctx.get(person)).toEqual({
      civis: false,
      paterfamilias: true,
      servus: true,
      vir: true,
      coniugium: false,
      senator: false,
    })

    person.reset(ctx, 'civis', 'servus')
    person.omit(ctx, 'coniugium')

    expect(ctx.get(person)).toEqual({
      civis: true,
      paterfamilias: true,
      servus: false,
      vir: true,
      // omitted:
      // coniugium: false,
      senator: false,
    })
  })

  test('merge should add new keys', () => {
    const ctx = createCtx()

    const empty = reatomRecord<Record<string, number>>({})
    empty.merge(ctx, { newField: 1 })
    expect(ctx.get(empty)).toEqual({ newField: 1 })

    const record = reatomRecord<Record<string, unknown>>({ a: 1 })
    record.merge(ctx, { a: 1, b: 2 })
    expect(ctx.get(record)).toEqual({ a: 1, b: 2 })

    record.merge(ctx, { c: undefined })
    expect(Object.keys(ctx.get(record))).toEqual(['a', 'b', 'c'])
  })

  test('merge should not update the state if the slice changes nothing', () => {
    const ctx = createCtx()
    const record = reatomRecord({ a: 1, b: 2 })
    const cb = vi.fn()
    ctx.subscribe(record, cb)
    const state = ctx.get(record)
    cb.mockClear()

    record.merge(ctx, { a: 1 })
    record.merge(ctx, {})

    expect(ctx.get(record)).toBe(state)
    expect(cb).not.toHaveBeenCalled()
  })
})
