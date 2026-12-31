import { expectTypeOf, test } from 'test'

import { type FieldAtom, reatomField } from './reatomField'
import { type FieldArrayAtom, reatomFieldArray } from './reatomFieldArray'

test(`fields type inference from init state`, () => {
  expectTypeOf(reatomFieldArray(['a', 'b', 'c'])).toEqualTypeOf<
    FieldArrayAtom<string, string>
  >()

  expectTypeOf(
    reatomFieldArray<'a' | 'b' | 'c'>(['a', 'b', 'c']),
  ).toEqualTypeOf<FieldArrayAtom<'a' | 'b' | 'c', 'a' | 'b' | 'c'>>()

  expectTypeOf(reatomFieldArray(['', true, true])).toEqualTypeOf<
    FieldArrayAtom<string | boolean, string | boolean>
  >()

  expectTypeOf(reatomFieldArray([1, 2, 3])).toEqualTypeOf<
    FieldArrayAtom<number, number>
  >()
})

test(`fields type inference from create factory`, () => {
  expectTypeOf(reatomFieldArray((param: string) => param)).toEqualTypeOf<
    FieldArrayAtom<string, string>
  >()

  expectTypeOf(
    reatomFieldArray((param) => String(param), 'name'),
  ).toEqualTypeOf<FieldArrayAtom<unknown, string>>()

  expectTypeOf(
    reatomFieldArray([], {
      create: (param: string) => ({ param }),
    }),
  ).toEqualTypeOf<FieldArrayAtom<string, { param: string }>>()

  expectTypeOf(
    reatomFieldArray(['hey!'], {
      create: (param) => ({ param }),
    }),
  ).toEqualTypeOf<FieldArrayAtom<string, { param: string }>>()

  expectTypeOf(
    reatomFieldArray(['literal' as const], {
      create: (param) => ({ param: String(param) }),
    }),
  ).toEqualTypeOf<FieldArrayAtom<'literal', { param: string }>>()

  expectTypeOf(
    reatomFieldArray([{ label: 'label', value: true }], {
      create: (param) => reatomField(param),
    }),
  ).toEqualTypeOf<
    FieldArrayAtom<
      { label: string; value: boolean },
      FieldAtom<{ label: string; value: boolean }>
    >
  >()
})

test(`create accepts the items of nested field arrays`, () => {
  const contacts = reatomFieldArray([{ phones: reatomFieldArray(['']) }])
  contacts.create({ phones: ['1'] })
  contacts.reset([{ phones: ['1'] }])
  contacts.initState.set([{ phones: ['1'] }])
  // @ts-expect-error a phone number is a string
  contacts.create({ phones: [1] })
})

test(`plain items cannot skip a nested factory`, () => {
  const phones = reatomFieldArray(({ number }: { number: string }) => ({
    number,
    verified: false,
  }))
  const contacts = reatomFieldArray([{ phones }])
  // @ts-expect-error a plain array would not create the verified field
  contacts.create({ phones: [{ number: '1' }] })
  // @ts-expect-error reset must also preserve the factory
  contacts.reset([{ phones: [{ number: '1' }] }])
  // @ts-expect-error the initial state needs the same factory
  contacts.initState.set([{ phones: [{ number: '1' }] }])
  const row = contacts.create({ phones })
  row.phones.create({ number: '1' })
  expectTypeOf(row.phones.array()[0]!.verified()).toBeBoolean()
})

test(`an outer factory receives its declared input`, () => {
  const phones = reatomFieldArray([''])
  const contacts = reatomFieldArray((input: { phones: typeof phones }) => ({
    count: input.phones.array().length,
  }))
  contacts.create({ phones })
  expectTypeOf(contacts.create)
    .parameter(0)
    .toEqualTypeOf<{ phones: typeof phones }>()
})

test(`create accepts the items of deeply nested field arrays`, () => {
  const tables = reatomFieldArray([
    { rows: reatomFieldArray([{ cells: reatomFieldArray([1]) }]) },
  ])

  tables.create({ rows: [{ cells: [1, 2] }] })
  // @ts-expect-error a cell is a number
  tables.create({ rows: [{ cells: ['1'] }] })
})

test(`create accepts the items of an optional nested field array`, () => {
  const contacts = reatomFieldArray(
    new Array<{ tags?: FieldArrayAtom<string, string> }>(),
  )

  contacts.create({})
  contacts.create({ tags: ['friend'] })
})

test(`create keeps the types of any and never`, () => {
  const rows = reatomFieldArray([{ metadata: {} as any, tags: [] }])

  rows.create({ metadata: {}, tags: [] })
  // @ts-expect-error the items of an empty literal are never
  rows.create({ metadata: {}, tags: [['a']] })
})

test(`create accepts ready atoms`, () => {
  const contacts = reatomFieldArray([
    { name: reatomField(''), phones: reatomFieldArray(['']) },
  ])

  contacts.create({ name: reatomField('Ann'), phones: reatomFieldArray(['1']) })
  // @ts-expect-error a phone is a string
  contacts.create({ name: reatomField('Ann'), phones: reatomFieldArray([1]) })
})

test(`create accepts a generic param`, () => {
  const add = <T>(array: FieldArrayAtom<T, any>, item: T) => {
    array.create(item)
    array.reset([item])
  }

  add(reatomFieldArray(['']), 'Ann')
  // @ts-expect-error an item is a string
  add(reatomFieldArray(['']), 1)
})
