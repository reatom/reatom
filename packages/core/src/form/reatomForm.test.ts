import { describe, expect, test, vi } from 'test'
import { z } from 'zod'

import {
  abortVar,
  type Atom,
  atom,
  computed,
  getCalls,
  isConnected,
  noop,
  notify,
  reatomBoolean,
  sleep,
  throwAbort,
  withAsyncData,
  withCallHook,
  withComputed,
  withMiddleware,
  wrap,
} from '../'
import {
  type FieldArrayAtom,
  type FieldAtom,
  type FieldValidateOption,
  reatomField,
  reatomFieldArray,
  reatomFieldSet,
  reatomForm,
  withField,
} from '.'

test(`adding and removing fields`, async () => {
  const name = 'addingAndRemovingFields'

  const form = reatomForm({
    field: reatomField('initial', `${name}.field`),
    list: reatomFieldArray({
      initState: ['initial'],
      create: (param) => reatomField(param, `${name}.field`),
    }),
  })

  expect(form.fields.field()).toBe('initial')
  expect(form.fields.list().size).toBe(1)

  form.fields.list.create('initial')
  expect(form.fields.list().size).toBe(2)

  form.fields.list.clear()
  expect(form.fields.list().size).toBe(0)
})

test('focus states', () => {
  const form = reatomForm({
    field1: '',
    field2: '',
    list: reatomFieldArray({
      initState: ['initial'],
      create: (param) => reatomField(param, 'fieldAtom'),
    }),
  })

  form.fields.field1.change('value')
  form.fields.field2.change('value')
  notify()

  expect(form.focus()).toEqual({
    active: false,
    dirty: true,
    touched: true,
  })

  form.fields.field1.focus.in()
  expect(form.focus().active).toBe(true)

  form.fields.field1.focus.out()
  expect(form.focus().active).toBe(false)
  expect(form.focus().touched).toBe(true)

  form.reset()

  const [arrField] = form.fields.list.array()
  arrField!.change('value')
  notify()

  expect(arrField!.focus()).toEqual({
    active: false,
    dirty: true,
    touched: true,
  })
  expect(form.focus()).toEqual({
    active: false,
    dirty: true,
    touched: true,
  })

  form.fields.list.clear()
  notify()

  expect(form.focus()).toEqual({
    active: false,
    dirty: true,
    touched: true,
  })

  form.reset()

  expect(form.focus()).toEqual({
    active: false,
    dirty: false,
    touched: false,
  })
})

describe('validation states', async () => {
  const contract: FieldValidateOption<string> = ({ value }) =>
    value == 'errorValue' ? 'Contract error' : undefined

  test('base', async () => {
    const validate: FieldValidateOption<string> = async ({ value }) => {
      await sleep()
      if (value === 'errorValue') throw new Error('Contract error')
    }

    const form = reatomForm(
      {
        field1: reatomField('', { validate: contract, validateOnChange: true }),
        field2: reatomField('', { validate: contract, validateOnChange: true }),
        field3: reatomField('', { validate, validateOnChange: true }),
        rest: reatomFieldArray<string>([]),
      },
      {
        name: 'testForm',
        onSubmit: noop,
        validateBeforeSubmit: () => {
          throw new Error('Form validation error')
        },
      },
    )

    const { field1, field2, field3, rest } = form.fields

    field1.change('value')
    field2.change('value')

    expect(form.validation()).toMatchObject({
      errors: [],
      triggered: false,
      validating: undefined,
    })

    field2.change('errorValue')
    notify()

    expect(form.validation()).toMatchObject({
      errors: [{ message: 'Contract error' }],
      triggered: false,
      validating: undefined,
    })

    field3.change('hey')
    notify()

    expect(form.validation()).toMatchObject({
      errors: [{ message: 'Contract error' }],
      triggered: true,
    })
    expect(form.validation().validating).toBeInstanceOf(Promise)

    field2.reset()

    await wrap(form.submit().catch(noop))
    expect(form.submit.error()?.message).toBe('Form validation error')

    expect(form.validation()).toEqual({
      errors: [],
      triggered: true,
      validating: undefined,
    })

    const fieldNoValidationTrigger = rest.create('')
    fieldNoValidationTrigger.change('value')

    expect(form.validation()).toEqual({
      errors: [],
      triggered: true,
      validating: undefined,
    })

    rest.clear()
    field1.change('value')

    expect(form.validation()).toEqual({
      errors: [],
      triggered: true,
      validating: undefined,
    })
  })

  test('correct states with schema', async () => {
    const onSubmit = vi.fn()

    const form = reatomForm(
      {
        field1: '',
        field2: reatomField('', { validate: contract }),
      },
      {
        name: 'testForm',
        validateOnChange: true,
        onSubmit,
        schema: z.object({
          field1: z.string().min(1, 'Too short'),
        }),
      },
    )

    await wrap(form.submit().catch(noop))

    expect(form.validation()).toMatchObject({
      errors: [{ message: 'Too short' }],
      triggered: true,
      validating: undefined,
    })

    expect(onSubmit).not.toBeCalled()
  })
})

test('validation and focus states with disabled fields', async () => {
  const contract: FieldValidateOption<string> = ({ value }) => {
    if (value === 'errorValue') throw new Error('Contract error')
  }

  const form = reatomForm(
    {
      field1: reatomField('', { validate: contract, validateOnChange: true }),
    },
    'testForm',
  )

  form.fields.field1.change('errorValue')
  notify()
  expect(form.validation()).toMatchObject({
    errors: [{ message: 'Contract error' }],
    triggered: true,
  })
  expect(form.focus()).toMatchObject({ touched: true, dirty: true })

  form.fields.field1.disabled.set(true)
  notify()
  expect(form.validation()).toMatchObject({ errors: [], triggered: true })
  expect(form.focus()).toMatchObject({ touched: false, dirty: false })

  form.fields.field1.disabled.set(false)
  notify()
  expect(form.validation()).toMatchObject({
    errors: [{ message: 'Contract error' }],
    triggered: true,
  })
  expect(form.focus()).toMatchObject({ touched: true, dirty: true })
})

test('fields that are disabled during the submit keep their errors', async () => {
  const onSubmit = vi.fn()
  const email = reatomField('', {
    name: 'signup.email',
    validateOnChange: true,
    validate: ({ state }) => (state ? undefined : 'email required'),
  })
  const handle = reatomField('taken', {
    name: 'signup.handle',
    validateOnChange: true,
    validate: async ({ state }) => {
      await wrap(sleep(5))
      return state === 'taken' ? 'handle taken' : undefined
    },
  })
  const form = reatomForm({ email, handle }, { name: 'signup', onSubmit })
  const submit = () => {
    const promise = form.submit()
    email.disabled.set(true)
    handle.disabled.set(true)
    return promise.finally(
      wrap(() => {
        email.disabled.set(false)
        handle.disabled.set(false)
      }),
    )
  }

  await wrap(expect(submit()).rejects.toThrow('email required'))
  email.set('ann@free.io')
  await wrap(expect(submit()).rejects.toThrow('handle taken'))
  expect(onSubmit).not.toHaveBeenCalled()

  handle.set('ann')
  await wrap(submit())
  expect(onSubmit).toHaveBeenCalledTimes(1)
})

test('a field array that is disabled during the submit keeps its error', async () => {
  const onSubmit = vi.fn()
  const form = reatomForm(
    {
      guests: reatomFieldArray([] as string[], {
        name: 'party.guests',
        validate: async ({ state }) => {
          await wrap(sleep(5))
          return state.length ? undefined : 'Guest required'
        },
      }),
    },
    { name: 'party', onSubmit },
  )

  const submit = form.submit()
  form.fields.guests.disabled.set(true)

  await wrap(expect(submit).rejects.toThrow('Guest required'))
  expect(onSubmit).not.toHaveBeenCalled()
})

test('validation states with disabled fields and defined schema', async () => {
  const formWithSchema = reatomForm(
    {
      field1: '',
    },
    {
      validateOnChange: true,
      schema: z.object({
        field1: z
          .string()
          .refine((value) => value !== 'errorValue', 'Schema contract error'),
      }),
    },
  )

  const targetField = formWithSchema.fields.field1

  targetField.change('errorValue')
  notify()
  expect(formWithSchema.validation()).toMatchObject({
    errors: [{ message: 'Schema contract error' }],
  })

  targetField.change('validValue')
  notify()
  expect(formWithSchema.validation()).toMatchObject({ errors: [] })

  targetField.disabled.set(true)
  targetField.change('errorValue')
  notify()
  expect(formWithSchema.validation()).toMatchObject({ errors: [] })
})

test('default options for fields', async () => {
  const form = reatomForm({
    field: reatomField('initial', { validate: noop }),
    array: reatomFieldArray(['one', 'two', 'free']),
  })

  const { field, array } = form.fields

  field.change('value')

  expect(field.validation()).toEqual({
    error: undefined,
    triggered: false,
    validating: undefined,
  })

  array.array().forEach((field) => {
    field.change('value')

    expect(field.validation()).toEqual({
      error: undefined,
      triggered: true,
      validating: undefined,
    })
  })
})

describe('fieldArray and array literals as a fieldArray', () => {
  test('flat array literals', () => {
    const form = reatomForm({
      array: ['hey'],
    })

    const arrayField = form.fields.array
    expect(arrayField.array().length).toBe(1)

    const field = arrayField.array()[0]!
    expect(field.value()).toBe('hey')

    arrayField.create('new')
    expect(arrayField.array().length).toBe(2)

    const newField = arrayField.array()[1]!
    expect(newField.value()).toBe('new')
  })

  test('nested array literals and using fieldArray deep inside', () => {
    const form = reatomForm({
      nestedArray: [
        {
          array: ['hey'],
          emptyArray: new Array<string>(),
          emptyArrayExplicit: reatomFieldArray([]),
        },
      ],
    })

    const nestedArray = form.fields.nestedArray.array()
    expect(nestedArray.length).toBe(1)

    const array = nestedArray[0]!.array.array
    expect(array().length).toBe(1)

    expect(array()[0]!.value()).toBe('hey')

    nestedArray[0]!.array.create('new')
    expect(array().length).toBe(2)

    expect(array()[1]!.value()).toBe('new')

    const emptyArray = nestedArray[0]!.emptyArray.array
    expect(emptyArray().length).toBe(0)

    const emptyArrayExplicit = nestedArray[0]!.emptyArrayExplicit.array
    expect(emptyArrayExplicit().length).toBe(0)

    nestedArray[0]!.emptyArray.create('new')
    expect(emptyArray().length).toBe(1)
  })

  test('nested array literals and fieldArray in initState', () => {
    const form = reatomForm({
      addresses: [
        {
          country: '',
          street: '',
          city: '',
          tags: ['defaultTag', 'defaultTag2'],
          phoneNumbers: reatomFieldArray({
            initState: Array<{ number: string; priority: boolean }>(),
            create: ({ number, priority }) => ({
              number,
              priority: reatomBoolean(priority).extend(withField()),
            }),
          }),
        },
      ],
    })

    const addresses = form.fields.addresses.array()
    const phoneNumbers = addresses[0]!.phoneNumbers
    expect(phoneNumbers.array().length).toBe(0)

    phoneNumbers.create({ number: '778899', priority: true })
    expect(phoneNumbers.array().length).toBe(1)
  })
})

describe('fieldArray own state in form aggregates', () => {
  const tagsField = () =>
    reatomFieldArray(['reatom'], {
      validate: ({ state }) =>
        state.length < 1 ? 'At least one tag' : undefined,
    })

  test('submit runs the array validate and rejects', async () => {
    const onSubmit = vi.fn()
    const form = reatomForm(
      { tags: tagsField() },
      { name: 'arrayValidateSubmit', onSubmit },
    )

    form.fields.tags.clear()
    await wrap(form.submit().catch(noop))

    expect(onSubmit).not.toHaveBeenCalled()
    expect(form.fields.tags.validation().triggered).toBe(true)
    expect(form.submit.error()?.message).toBe('At least one tag')
  })

  test('validation includes array errors', () => {
    const form = reatomForm({ tags: tagsField() }, 'arrayValidateErrors')

    form.fields.tags.clear()
    form.fields.tags.validation.trigger()

    expect(form.validation().errors).toMatchObject([
      { message: 'At least one tag', field: form.fields.tags },
    ])
  })

  test('focus includes array dirty and touched', () => {
    const form = reatomForm(
      { title: '', tags: reatomFieldArray(['reatom']) },
      'arrayFocus',
    )

    form.fields.tags.clear()
    notify()

    expect(form.fields.tags.focus()).toMatchObject({
      dirty: true,
      touched: true,
    })
    expect(form.focus()).toMatchObject({ dirty: true, touched: true })
  })

  test('nested arrays count, in the order of the fields tree', async () => {
    const onSubmit = vi.fn()
    const form = reatomForm(
      {
        title: reatomField('', { validate: () => 'title' }),
        users: reatomFieldArray(['Ann'], {
          create: (name: string) => ({
            name,
            tags: reatomFieldArray(new Array<string>(), {
              validate: ({ state }) => (state.length ? undefined : 'tags'),
            }),
          }),
          validate: () => 'users',
        }),
      },
      { name: 'arrayNestedOrder', onSubmit },
    )
    const [user] = form.fields.users.array()

    expect(form.allFieldsList()).toEqual([
      form.fields.title,
      form.fields.users,
      user!.name,
      user!.tags,
    ])

    await wrap(form.submit().catch(noop))

    expect(onSubmit).not.toHaveBeenCalled()
    expect(form.submit.error()?.message).toBe('title')
    expect(form.validation().errors.map((e) => e.message)).toEqual([
      'title',
      'users',
      'tags',
    ])
  })

  test('a schema error of an array does not block submit after an item is fixed', async () => {
    const onSubmit = vi.fn()
    const form = reatomForm(
      { tags: reatomFieldArray(['a', 'a']) },
      {
        name: 'arraySchemaError',
        schema: z.object({
          tags: z
            .array(z.string())
            .refine((tags) => new Set(tags).size === tags.length, 'Duplicate'),
        }),
        onSubmit,
      },
    )

    await wrap(form.submit().catch(noop))
    expect(form.validation().errors).toMatchObject([{ message: 'Duplicate' }])

    form.fields.tags.array()[0]!.set('b')
    await wrap(form.submit())

    expect(onSubmit).toHaveBeenCalledWith({ tags: ['b', 'a'] })
    expect(form.validation().errors).toEqual([])
  })

  test('async array validation does not hide a sync error of a field', async () => {
    const onSubmit = vi.fn()
    const validated = vi.fn()
    const form = reatomForm(
      {
        title: reatomField('', { validate: () => 'title' }),
        tags: reatomFieldArray(['reatom'], {
          validate: async () => {
            await wrap(sleep())
            validated()
          },
        }),
      },
      { name: 'arrayAsyncValidate', onSubmit },
    )

    await wrap(form.submit().catch(noop))

    expect(validated).toHaveBeenCalledTimes(1)
    expect(onSubmit).not.toHaveBeenCalled()
    expect(form.submit.error()?.message).toBe('title')
  })

  test('each submit validates the current items', async () => {
    const onSubmit = vi.fn()
    const form = reatomForm(
      {
        tags: reatomFieldArray(['bad'], {
          validate: ({ state }) =>
            state.some((tag) => tag() === 'bad') ? 'invalid' : undefined,
        }),
      },
      { name: 'arrayRepeatedSubmit', onSubmit },
    )
    const [tag] = form.fields.tags.array()

    await wrap(form.submit().catch(noop))
    await wrap(form.submit().catch(noop))
    expect(onSubmit).not.toHaveBeenCalled()

    tag!.set('good')
    await wrap(form.submit())
    expect(onSubmit).toHaveBeenCalledTimes(1)

    tag!.set('bad')
    await wrap(form.submit().catch(noop))
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  test('an array schema checks an item edited while it waits', async () => {
    const gate = Promise.withResolvers<void>()
    const guests = reatomFieldArray<string, string>(['Bob', 'Ann'], {
      validate: z.array(z.any()).refine(async (rows) => {
        const names = rows.map((row) => row())
        await gate.promise
        return new Set(names).size === names.length
      }, 'duplicate'),
    })
    const onSubmit = vi.fn()
    const form = reatomForm({ guests }, { onSubmit })
    const submit = form.submit()
    guests.array()[1]!.change('Bob')
    gate.resolve()
    await wrap(expect(submit).rejects.toThrow('duplicate'))
    expect(onSubmit).toHaveBeenCalledTimes(0)
  })

  test('concurrent submits do not bypass async array validation', async () => {
    const onSubmit = vi.fn()
    const form = reatomForm(
      {
        tags: reatomFieldArray(['reatom'], {
          validate: async () => {
            await wrap(sleep())
            return 'invalid'
          },
        }),
      },
      { name: 'arrayConcurrentSubmit', onSubmit },
    )

    await wrap(
      Promise.all([form.submit().catch(noop), form.submit().catch(noop)]),
    )

    expect(onSubmit).not.toHaveBeenCalled()
    expect(form.validation().errors).toMatchObject([{ message: 'invalid' }])
  })

  test('submit waits for a validation that a fieldset started again', async () => {
    const onSubmit = vi.fn()
    const form = reatomForm(
      {
        tags: reatomFieldArray(['reatom'], {
          validate: async () => {
            await wrap(sleep(5))
            return 'invalid'
          },
        }),
      },
      { name: 'arrayReplacedValidation', onSubmit },
    )
    const step = reatomFieldSet({ tags: form.fields.tags }, 'arrayStep')

    const submit = form.submit().catch(noop)
    await wrap(sleep())
    step.validation.trigger()
    await wrap(submit)

    expect(onSubmit).not.toHaveBeenCalled()
    expect(form.submit.error()?.message).toBe('invalid')
  })

  test('submit sees an array error that appears while it waits for another array', async () => {
    const onSubmit = vi.fn()
    let error: string | undefined
    const form = reatomForm(
      {
        a: reatomFieldArray(['a'], {
          validate: async () => {
            await wrap(sleep(1))
            return error
          },
        }),
        b: reatomFieldArray(['b'], {
          validate: async () => {
            await wrap(sleep(20))
          },
        }),
      },
      { name: 'arrayLateError', onSubmit },
    )
    const stepA = reatomFieldSet({ a: form.fields.a }, 'arrayStepA')
    const stepB = reatomFieldSet({ b: form.fields.b }, 'arrayStepB')

    const submit = form.submit().catch(noop)
    await wrap(sleep(5))
    stepB.validation.trigger()
    await wrap(sleep(5))
    error = 'invalid'
    stepA.validation.trigger()
    await wrap(submit)

    expect(onSubmit).not.toHaveBeenCalled()
    expect(form.submit.error()?.message).toBe('invalid')
  })

  test('submit does not wait for a disabled array', async () => {
    const onSubmit = vi.fn()
    const dependency = atom(0, 'arrayDisabledDependency')
    let hangs = false
    const form = reatomForm(
      {
        title: reatomField('', {
          validate: async () => {
            await wrap(sleep())
          },
        }),
        tags: reatomFieldArray(['reatom'], {
          validate: () => {
            dependency()
            return hangs ? new Promise<undefined>(() => {}) : undefined
          },
        }),
      },
      { name: 'arrayDisabledPending', onSubmit },
    )

    form.fields.tags.validation.trigger()
    hangs = true
    form.fields.tags.disabled.set(true)
    notify()
    dependency.set(1)
    notify()
    await wrap(form.submit())

    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  test('form validation runs an async schema once', async () => {
    const validate = vi.fn(async (value: unknown) => ({
      value: value as { tags: string[] },
    }))
    const form = reatomForm(
      { tags: reatomFieldArray(new Array<string>()) },
      {
        name: 'arrayAsyncSchema',
        schema: { '~standard': { version: 1, vendor: 'test', validate } },
      },
    )

    expect(await wrap(form.validation.trigger())).toEqual({ tags: [] })
    expect(validate).toHaveBeenCalledTimes(1)
  })

  test('an async check does not hide a server error of another field', async () => {
    const validate = async () => {}
    for (const checked of [
      reatomFieldArray(['reatom'], { validate }),
      reatomField('', { validate }),
    ]) {
      const onSubmit = vi.fn()
      const form = reatomForm({ name: '', checked }, { onSubmit })
      form.fields.name.validation.errors.set([
        { source: 'server', message: 'taken' },
      ])

      await wrap(form.submit().catch(noop))
      await wrap(form.submit().catch(noop))

      expect(onSubmit).not.toHaveBeenCalled()
      expect(form.submit.error()?.message).toBe('taken')
    }
  })

  test('a server error of an array does not block the next submit', async () => {
    const onSubmit = vi.fn()
    const form = reatomForm(
      { tags: reatomFieldArray(['reatom']) },
      { name: 'arrayServerError', onSubmit },
    )

    form.fields.tags.validation.errors.set([
      { source: 'submission', message: 'taken' },
    ])
    expect(form.validation().errors).toMatchObject([{ message: 'taken' }])

    await wrap(form.submit())
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(form.validation().errors).toEqual([])
  })

  test('submit waits for an item check that the array has started again', async () => {
    const onSubmit = vi.fn()
    const tags: FieldArrayAtom<string, FieldAtom<string>> = reatomFieldArray(
      ['bad'],
      {
        create: (tag: string) =>
          reatomField(tag, {
            validate: async () => {
              tags.validation().error
              await wrap(sleep(5))
              return 'invalid'
            },
          }),
        validate: async () => {
          await wrap(sleep(1))
        },
      },
    )
    const form = reatomForm({ tags }, { onSubmit })

    await wrap(form.submit().catch(noop))

    expect(onSubmit).not.toHaveBeenCalled()
    expect(form.submit.error()?.message).toBe('invalid')
  })

  test('a fieldset trigger does not cancel the schema run of a submit', async () => {
    const onSubmit = vi.fn()
    const gate = Promise.withResolvers<void>()
    const validate = vi.fn(async (value: unknown) => {
      await wrap(gate.promise)
      return { value: value as { tags: string[] } }
    })
    const tags = reatomFieldArray(['reatom'])
    const form = reatomForm(
      { tags },
      {
        schema: { '~standard': { version: 1, vendor: 'test', validate } },
        onSubmit,
      },
    )

    const submit = form.submit()
    await wrap(sleep())
    reatomFieldSet({ tags }).validation.trigger()
    gate.resolve()
    await wrap(submit)

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(validate).toHaveBeenCalledTimes(1)
  })

  test('an edit of an array during the schema run of a submit is validated', async () => {
    const onSubmit = vi.fn()
    const gate = Promise.withResolvers<void>()
    const validate = async (input: unknown) => {
      const value = input as { tags: string[] }
      await wrap(gate.promise)
      return value.tags.includes('bad')
        ? { issues: [{ path: ['tags'], message: 'bad tag' }] }
        : { value }
    }
    const tags = reatomFieldArray(new Array<string>(), {
      validateOnChange: true,
    })
    const form = reatomForm(
      { tags },
      {
        schema: { '~standard': { version: 1, vendor: 'test', validate } },
        onSubmit,
      },
    )

    const submit = form.submit().catch(noop)
    await wrap(sleep())
    tags.create('bad')
    gate.resolve()
    await wrap(submit)
    await wrap(sleep(10))

    expect(onSubmit).not.toHaveBeenCalled()
    expect(tags.validation.errors()).toMatchObject([{ message: 'bad tag' }])
  })

  for (const keepErrorDuringValidating of [false, true])
    test(`an edit of an array and a submit in the same tick, keepErrorDuringValidating: ${keepErrorDuringValidating}`, async () => {
      const onSubmit = vi.fn()
      const tags = reatomFieldArray(new Array<string>(), {
        keepErrorDuringValidating,
        validate: async ({ state }) => {
          await wrap(sleep())
          return state.length ? undefined : 'empty'
        },
      })
      const form = reatomForm({ tags }, { onSubmit })
      await wrap(form.submit().catch(noop))

      tags.create('reatom')
      await wrap(form.submit())
      expect(onSubmit).toHaveBeenCalledTimes(1)

      tags.clear()
      await wrap(form.submit().catch(noop))
      expect(onSubmit).toHaveBeenCalledTimes(1)
      expect(form.submit.error()?.message).toBe('empty')
    })

  describe.each([
    { name: 'without a check', validate: undefined },
    { name: 'sync check', validate: () => undefined },
    {
      name: 'async check',
      validate: async () => {
        await wrap(sleep())
      },
    },
  ])('a schema error of an array, $name', ({ validate }) => {
    test.each(['reset', 'clearErrors'] as const)(
      'does not come back after %s when another field stops the submit',
      async (way) => {
        const tags = reatomFieldArray([] as string[], { validate })
        const title = reatomField('title', {
          validate: ({ state }) => (state ? undefined : 'required'),
        })
        const form = reatomForm(
          { title, tags },
          {
            schema: z.object({
              title: z.string(),
              tags: z.array(z.string()).min(1, 'need tags'),
            }),
          },
        )
        await wrap(form.submit().catch(noop))
        expect(tags.validation().error).toBe('need tags')

        if (way === 'reset') tags.reset(['good'])
        else tags.validation.clearErrors()
        title.change('')
        await wrap(sleep())
        await wrap(form.submit().catch(noop))
        expect(form.submit.error()?.message).toBe('required')
        expect(tags.validation().error).toBe(undefined)
      },
    )
  })

  describe('an old schema error of an array', () => {
    const setup = ({
      validateTags,
      validateTitle = (title) => (title ? undefined : 'required'),
      ...options
    }: {
      validateTags?: (tags: unknown[]) => string | undefined
      validateTitle?: (
        title: string,
        tags: FieldArrayAtom<string>,
      ) => string | undefined
      keepErrorOnChange?: boolean
      validateOnBlur?: boolean
    } = {}) => {
      const tags = reatomFieldArray([] as string[], {
        validate: ({ state }) => validateTags?.(state),
      })
      const title = reatomField('title', {
        validate: ({ state }) => validateTitle(state, tags as any),
      })
      const form = reatomForm(
        { tags, title },
        {
          ...options,
          schema: z.object({
            tags: z.array(z.string()).min(1, 'need tags'),
            title: z.string(),
          }),
        },
      )
      return { form, tags, title }
    }

    test('does not stop a field that reads it after the array is corrected', async () => {
      const { form, tags } = setup({
        validateTitle: (_, tags) =>
          tags.validation().error ? 'invalid tags' : undefined,
      })
      await wrap(form.submit().catch(noop))
      tags.create('one')
      await wrap(sleep())
      await wrap(form.submit())

      expect(form.submitted()).toBe(true)
    })

    test.each([false, true])(
      'goes away with a change of the array, keepErrorOnChange: %s',
      async (keepErrorOnChange) => {
        const { form, tags, title } = setup({ keepErrorOnChange })
        await wrap(form.submit().catch(noop))
        expect(tags.validation().error).toBe('need tags')
        tags.create('one')
        title.change('')
        await wrap(form.submit().catch(noop))

        expect(form.submit.error()?.message).toBe('required')
        expect(tags.validation().error).toBe(undefined)
      },
    )

    test('goes away if the array has changed while an async schema ran', async () => {
      const tags = reatomFieldArray([] as string[])
      const title = reatomField('title', {
        validate: ({ state }) => (state ? undefined : 'required'),
      })
      const form = reatomForm(
        { tags, title },
        {
          schema: z.object({
            tags: z.array(z.string()).refine(async (tags) => {
              await sleep(5)
              return tags.length
            }, 'need tags'),
            title: z.string(),
          }),
        },
      )
      const submit = form.submit().catch(noop)
      await wrap(sleep())
      tags.create('one')
      await wrap(submit)
      expect(tags.validation().error).toBe('need tags')

      title.change('')
      await wrap(sleep())
      await wrap(form.submit().catch(noop))
      expect(form.submit.error()?.message).toBe('required')
      expect(tags.validation().error).toBe(undefined)
    })

    test('an optional field that becomes empty loses its error', async () => {
      const title = reatomField<string | undefined>('bad', {
        validate: ({ state }) => state,
      })
      const form = reatomForm({ title })
      await wrap(form.submit().catch(noop))
      expect(title.validation().error).toBe('bad')
      title.change(undefined)
      await wrap(sleep())
      await wrap(form.submit())

      expect(form.submitted()).toBe(true)
      expect(title.validation().error).toBe(undefined)
    })

    test.each(['an item', 'another field'])(
      'does not stop a field that reads it after a correction of %s',
      async (corrected) => {
        const tags = reatomFieldArray(['a', 'a'])
        const max = reatomField(1)
        const section = reatomFieldSet({ tags })
        const code = reatomField('', {
          validate: () =>
            section.validation().errors.length ? 'fix tags first' : undefined,
        })
        const onSubmit = vi.fn()
        const isWrong = (value: { tags: string[]; max: number }) =>
          corrected === 'an item'
            ? new Set(value.tags).size < value.tags.length
            : value.tags.length > value.max
        const form = reatomForm(
          { tags, max, code },
          {
            schema: {
              '~standard': {
                version: 1,
                vendor: 'test',
                validate: (value: any) =>
                  isWrong(value)
                    ? { issues: [{ message: 'wrong', path: ['tags'] }] }
                    : { value },
              },
            },
            onSubmit,
          },
        )
        await wrap(form.submit().catch(noop))
        expect(tags.validation().error).toBe('wrong')

        if (corrected === 'an item') tags.array()[1]!.change('b')
        else max.change(2)
        await wrap(sleep())
        await wrap(form.submit().catch(noop))
        await wrap(form.submit().catch(noop))

        expect(form.submit.error()).toBe(undefined)
        expect(onSubmit).toHaveBeenCalled()
      },
    )

    test('does not hide a new error of the array', async () => {
      const { form, tags } = setup({
        validateTags: (tags) => (tags.length === 1 ? 'need two' : undefined),
      })
      await wrap(form.submit().catch(noop))
      tags.create('one')
      await wrap(sleep())
      await wrap(form.submit().catch(noop))

      expect(tags.validation().error).toBe('need two')
    })
  })

  test.each([false, true])(
    'an edit of a field while a submit waits for an array, async: %s',
    async (isAsync) => {
      const start = reatomField(1)
      const end = reatomField(2, {
        validate: ({ state }): any => {
          const error = state < start() ? 'late' : undefined
          return isAsync ? wrap(sleep()).then(() => error) : error
        },
      })
      const guests = reatomFieldArray(['Ann'], {
        validate: async () => {
          await wrap(sleep(5))
        },
      })
      const onSubmit = vi.fn()
      const form = reatomForm({ start, end, guests }, { onSubmit })
      await wrap(form.submit())
      onSubmit.mockClear()

      guests.create('Bob')
      await wrap(sleep())
      const submit = form.submit().catch(noop)
      start.change(3)
      await wrap(submit)

      expect(onSubmit).not.toHaveBeenCalled()
      expect(form.submit.error()?.message).toBe('late')
    },
  )

  test('an old error of a corrected array does not block submit', async () => {
    const onSubmit = vi.fn()
    const tags = reatomFieldArray(new Array<string>(), {
      keepErrorDuringValidating: true,
      validate: async ({ state }) => {
        await wrap(sleep(5))
        return state.length ? undefined : 'empty'
      },
    })
    const form = reatomForm({ tags }, { onSubmit })
    await wrap(form.submit().catch(noop))
    expect(form.submit.error()?.message).toBe('empty')

    tags.create('reatom')
    await wrap(sleep())
    const submit = form.submit().catch(noop)
    await wrap(sleep())
    reatomFieldSet({ tags }).validation.trigger()
    await wrap(submit)

    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  describe('a validator that reads the validation of its form', () => {
    const items = {
      'no item validator': undefined,
      'an item validator': false,
      'the item reads the form too': true,
    }
    for (const isAsync of [false, true])
      for (const error of ['invalid', undefined])
        for (const isSubscribed of [false, true])
          for (const [item, itemReadsForm] of Object.entries(items))
            test(`${isAsync ? 'async' : 'sync'}, ${error ?? 'valid'}, subscribed: ${isSubscribed}, ${item}`, async () => {
              let calls = 0
              const check = (readsForm: boolean, result?: string): any => {
                if (++calls > 60) throw new Error('Too many checks')
                if (readsForm) form.validation()
                return isAsync ? wrap(sleep()).then(() => result) : result
              }
              const validateItem =
                itemReadsForm === undefined
                  ? undefined
                  : () => check(itemReadsForm)
              const onSubmit = vi.fn()
              const form = reatomForm(
                {
                  tags: reatomFieldArray(['reatom'], {
                    create: (tag: string) =>
                      reatomField(tag, { validate: validateItem }),
                    validate: () => check(true, error),
                  }),
                },
                { onSubmit },
              )
              if (isSubscribed) form.validation.subscribe()

              await wrap(form.submit().catch(noop))
              await wrap(sleep(5))
              expect(calls).toBeLessThan(10)
              expect(form.submit.error()?.message).toBe(error)

              const firstCalls = calls
              await wrap(form.submit().catch(noop))
              await wrap(sleep(5))
              if (!validateItem) expect(calls - firstCalls).toBe(1)
              else expect(calls - firstCalls).toBeLessThan(10)
              expect(form.submit.error()?.message).toBe(error)
              expect(onSubmit).toHaveBeenCalledTimes(error ? 0 : 2)
            })
  })

  test('a disabled array is not validated', async () => {
    const validate = vi.fn(() => 'invalid')
    const form = reatomForm(
      { tags: reatomFieldArray(['reatom'], { disabled: true, validate }) },
      'arrayDisabled',
    )

    await wrap(form.submit())
    expect(validate).not.toHaveBeenCalled()
  })

  test('reset restores nested arrays and clears array errors', async () => {
    const form = reatomForm(
      {
        users: reatomFieldArray(['Ann'], {
          create: (name: string) => ({
            name,
            tags: reatomFieldArray(['reatom'], {
              validate: ({ state }) => (state.length ? undefined : 'tags'),
            }),
          }),
        }),
      },
      'arrayNestedReset',
    )
    form.focus()

    form.fields.users.array()[0]!.tags.clear()
    await wrap(form.submit().catch(noop))
    expect(form.validation().errors).toMatchObject([{ message: 'tags' }])

    form.fields.users.clear()
    notify()
    form.reset()
    notify()

    expect(form()).toEqual({ users: [{ name: 'Ann', tags: ['reatom'] }] })
    expect(form.validation().errors).toEqual([])
    expect(form.focus()).toEqual({
      active: false,
      dirty: false,
      touched: false,
    })
  })
})

test('reset', () => {
  const form = reatomForm(
    {
      field: 'initial',
    },
    {
      name: 'testForm',
      onSubmit: () => {},
    },
  )

  const { field } = form.fields

  field.change('value')
  field.focus.in()
  field.focus.out()
  field.validation.trigger()

  form.reset()

  expect(field()).toBe('initial')
  expect(field.focus()).toEqual({
    active: false,
    dirty: false,
    touched: false,
  })
  expect(field.validation()).toEqual({
    error: undefined,
    triggered: false,
    validating: undefined,
  })
})

describe('init array', () => {
  test('flat fields with array', () => {
    const form = reatomForm({
      dummy: 1,
      list: [
        {
          kek: 'lel',
          arr: ['1', '2'],
        },
      ],
    })

    form.reset({ list: [] })

    expect(form.fields.list.array().length).toEqual(0)

    form.reset({
      list: [{ kek: 'lel', arr: ['1'] }],
    })

    expect(form.fields.dummy.value()).toEqual(1)
    expect(form.fields.list.array().length).toEqual(1)
    expect(form.fields.list.array()[0]!.arr.array()[0]!.value()).toEqual('1')
    expect(form.fields.dummy()).toEqual(1)
  })

  test('nested fields with array', () => {
    const form = reatomForm(
      {
        list: [
          {
            nestedList: [{ number: '123', priority: true }],
          },
        ],
      },
      {
        validateOnChange: true,
      },
    )

    let listArray = form.fields.list.array()
    expect(listArray.length).toEqual(1)

    expect(
      listArray[0]?.nestedList.array()?.[0]?.priority.options()
        .validateOnChange,
    ).toBe(true)

    form.reset({
      list: [
        {
          nestedList: [],
        },
        {
          nestedList: [
            { number: '321', priority: false },
            { number: '456', priority: true },
          ],
        },
      ],
    })

    listArray = form.fields.list.array()
    expect(listArray.length).toEqual(2)

    const firstItemNestedList = listArray[0]!.nestedList.array()
    expect(firstItemNestedList.length).toEqual(0)

    const secondItemNestedList = listArray[1]!.nestedList.array()
    expect(secondItemNestedList.length).toEqual(2)

    const firstNestedItem = secondItemNestedList[0]!
    expect(firstNestedItem.number()).toEqual('321')
    expect(firstNestedItem.priority()).toEqual(false)

    const secondNestedItem = secondItemNestedList[1]!
    expect(secondNestedItem.number()).toEqual('456')
    expect(secondNestedItem.priority()).toEqual(true)
  })
})

test('form should correctly initialize field options', async () => {
  const form = reatomForm(
    {
      age: 12,
      email: 'test',
      fieldWithDefault: reatomField('', { validateOnChange: false }),
    },
    {
      validateOnChange: true,
      validateOnBlur: true,
      keepErrorDuringValidating: true,
      keepErrorOnChange: true,
    },
  )

  expect(form.fields.age.options().validateOnChange).toBe(true)
  expect(form.fields.email.options().validateOnBlur).toBe(true)
  expect(form.fields.email.options().keepErrorDuringValidating).toBe(true)
  expect(form.fields.fieldWithDefault.options().keepErrorOnChange).toBe(true)
  expect(form.fields.fieldWithDefault.options().validateOnChange).toBe(false)
})

test('validating through form schema and placing errors to corresponding fields', async () => {
  const form = reatomForm(
    {
      age: 12,
      email: 'test',
      items: ['', 'valid'],
    },
    {
      schema: z.object({
        age: z.number().min(18),
        email: z.string().email(),
        items: z.array(z.string().min(1)).min(3),
      }),
    },
  )

  await wrap(form.submit().catch(noop))
  notify()

  expect(form.fields.age.validation().error).toBeTruthy()
  expect(form.fields.email.validation().error).toBeTruthy()
  expect(form.fields.items.validation().error).toBeTruthy()
  expect(form.fields.items.array()[0]!.validation().error).toBeTruthy()
  expect(form.fields.items.array()[1]!.validation().error).toBeFalsy()
})

test('triggering schema validation only for one field', async () => {
  const form = reatomForm(
    {
      age: 12,
      email: 'test',
      items: ['', 'valid'],
    },
    {
      validateOnChange: true,
      schema: z.object({
        age: z.number().min(18, 'must be minimum 18'),
        email: z.string().email(),
        items: z.array(z.string().min(1)),
      }),
    },
  )

  expect(form.validation().errors.length).toBeFalsy()

  form.fields.age.change(17)
  notify()
  expect(form.validation().errors[0]?.message).toBe('must be minimum 18')
  expect(form.fields.age.validation().error).toBe('must be minimum 18')

  form.validation.triggerSchemaValidation()
  expect(form.validation().errors.length).toBe(3)
})

test('correct handling of side errors from schema', async () => {
  const INVARIANT_ERR_MSG = 'value "min" should be less than "max" value'

  const form = reatomForm(
    {
      min: reatomField(0, {
        validate: ({ value }) =>
          value % 2 == 0 ? `shouldn't be even` : undefined,
      }),
      max: 10,
    },
    {
      validateOnChange: true,
      schema: z
        .object({
          min: z
            .number()
            .min(0, 'must be minimum 0')
            .max(20, 'must be up to 20'),
          max: z
            .number()
            .min(0, 'must be minimum 0')
            .max(20, 'must be up to 20'),
        })
        .superRefine(({ min, max }, ctx) => {
          if (min > max) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['min'],
              message: INVARIANT_ERR_MSG,
            })
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['max'],
              message: INVARIANT_ERR_MSG,
            })
          }
        }),
    },
  )

  form.fields.min.change(15)
  notify()

  expect(form.fields.max.validation().error).toBe(INVARIANT_ERR_MSG)
  expect(form.fields.min.validation().error).toBe(INVARIANT_ERR_MSG)

  form.fields.min.change(16)
  expect(form.fields.min.validation().error).toBe(INVARIANT_ERR_MSG)
  notify()
  expect(form.fields.min.validation.errors().length).toBe(2)

  form.fields.min.change(10)
  notify()

  expect(form.fields.max.validation().error).toBeFalsy()
  expect(form.fields.min.validation().error).toBe(`shouldn't be even`)

  form.fields.min.change(9)
  notify()

  expect(form.fields.max.validation().error).toBeFalsy()
  expect(form.fields.min.validation().error).toBeFalsy()
})

test('recipe: concurrent field validation with schema', async () => {
  const form = reatomForm(
    {
      age: reatomField(12, {
        validate: async () => {
          await wrap(sleep())
          throw new Error('validation error')
        },
      }),
    },
    {
      validateOnChange: true,
      schema: z.object({
        age: z.number().min(18, 'must be minimum 18'),
      }),
    },
  )

  form.validation.triggerSchemaValidation.extend(
    withCallHook(() => {
      form.fields.age.validation.trigger.abort()
    }),
  )

  form.fields.age.change(10)
  notify()
  expect(form.fields.age.validation()).toMatchObject({
    error: 'must be minimum 18',
  })
  await wrap(sleep())

  expect(form.fields.age.validation()).toMatchObject({
    error: 'must be minimum 18',
  })
})

test('recipe: autofocus', async () => {
  const form = reatomForm(
    {
      email: '',
      age: 12,
    },
    {
      schema: z.object({
        email: z.string().email(),
        age: z.number().min(18),
      }),
    },
  )
  const focusFn = vi.fn()
  form.fields.email.elementRef.set({ focus: focusFn })

  form.submit.onReject.extend(
    withCallHook(() => {
      const errorField = form
        .fieldsList()
        .find((field) => !!field.validation().error)
      errorField?.elementRef()?.focus()
    }),
  )

  await wrap(form.submit().catch(noop))
  expect(form.submit.error()).toBeInstanceOf(Error)
  expect(focusFn).toBeCalled()
})

test('validation trigger', async () => {
  const form = reatomForm(
    {
      email: reatomField('', {
        validate: ({ value }) => {
          if (value === 'async_email')
            return z.string().email().parseAsync(value)

          return z.string().email().parse(value)
        },
      }),
      age: 12,
    },
    {
      schema: z.object({
        age: z.number().min(18),
      }),
    },
  )

  const fieldSet = reatomFieldSet(form.fields)

  expect(fieldSet.validation.trigger().validating).toBe(undefined)
  form.fields.email.change('async_email')
  expect(fieldSet.validation.trigger().validating).toBeInstanceOf(Promise)
  form.fields.email.change('another')
  expect(fieldSet.validation.trigger().validating).toBe(undefined)

  form.reset({ email: 'async_email' })

  const promise = wrap(form.validation.trigger().catch(() => null))
  expect(fieldSet.validation.trigger().validating).toBeInstanceOf(Promise)
  const result = await promise
  expect(form.fields.age.validation().error).toBeTruthy()
  expect(result).toBeFalsy()
})

test('subsequent validation', async () => {
  const form = reatomForm(
    {
      email: '',
    },
    {
      name: 'emailOtpForm',
      schema: z.object({
        email: z.string().email(),
      }),
    },
  )

  form.fields.email.change('test')
  await wrap(form.submit().catch(noop))
  expect(form.fields.email.validation().error).toBeTruthy()

  form.fields.email.change('test@test.com')
  await wrap(form.submit().catch(noop))
  expect(form.fields.email.validation().error).toBeFalsy()
})

test('submit with params and return type', async () => {
  const form = reatomForm(
    {
      email: '',
    },
    {
      name: 'emailOtpForm',
      onSubmit: async (state, skipDebounce: boolean) => {
        return { state, skipDebounce }
      },
    },
  )

  const result = await wrap(form.submit(true))
  expect(result).toMatchObject({ state: { email: '' }, skipDebounce: true })
  expect(form.submit.data()).toMatchObject({
    state: { email: '' },
    skipDebounce: true,
  })
})

describe('submit during an async validation', () => {
  const setup = (options: { validateOnChange?: boolean } = {}) => {
    const sent: Array<string> = []
    // A held check ends only when the test calls `open`, not after some time.
    let gate: undefined | PromiseWithResolvers<void>
    const hold = () => (gate = Promise.withResolvers<void>()).resolve
    const validate = vi.fn(async ({ state }: { state: string }) => {
      await wrap(gate ? gate.promise : sleep(5))
      return state.startsWith('taken') ? 'taken' : undefined
    })
    const form = reatomForm(
      { email: reatomField('taken', { name: 'signUp.email', validate }) },
      {
        name: 'signUp',
        onSubmit: async ({ email }) => void sent.push(email),
        ...options,
      },
    )
    return { form, sent, validate, hold, email: form.fields.email }
  }

  test('a double click does not send an invalid value', async () => {
    const { form, sent, email } = setup()
    form.submit().catch(noop)
    await wrap(sleep())
    await wrap(expect(form.submit()).rejects.toThrow('taken'))
    expect(sent).toEqual([])
    expect(form.submitted()).toBe(false)
    expect(email.validation().error).toBe('taken')
  })

  test('an edit is validated before it is sent', async () => {
    const { form, sent, email, hold } = setup()
    let open = hold()
    email.change('free')
    const promise = form.submit()
    await wrap(sleep())
    email.change('taken too')
    open()
    await wrap(expect(promise).rejects.toThrow('taken'))
    expect(sent).toEqual([])

    open = hold()
    const second = form.submit().catch(noop)
    await wrap(sleep())
    email.change('free')
    open()
    await wrap(second)
    await wrap(form.submit())
    expect(sent.every((value) => value === 'free')).toBe(true)
    expect(form.submitted()).toBe(true)
  })

  for (const deferred of [false, true])
    test.each(['submit', 'blur', 'change'])(
      `trim a name on %s, async: ${deferred}`,
      async (when) => {
        const trim = (state: string) => {
          if (state !== state.trim()) name.set(state.trim())
        }
        const name: FieldAtom<string> = reatomField(' Ann ', {
          validate: ({ state }) =>
            deferred
              ? Promise.resolve().then(wrap(() => trim(state)))
              : trim(state),
        })
        const sent: string[] = []
        const form = reatomForm(
          { name },
          {
            validateOnChange: when === 'change',
            validateOnBlur: when === 'blur',
            onSubmit: (data) => void sent.push(data.name),
          },
        )
        if (when === 'change') name.change('  Ann ')
        if (when === 'blur') name.focus.out()
        notify()
        if (name.validation().validating)
          await wrap(name.validation().validating)
        await wrap(form.submit())
        await wrap(form.submit())
        expect(sent).toEqual(['Ann', 'Ann'])
      },
    )

  test.each(['state', 'field', 'form'])(
    'a validator replaces an address once using %s',
    async (read) => {
      let calls = 0
      const address: FieldAtom<{ country: string }> = reatomField(
        { country: 'us' },
        {
          async validate({ state }) {
            if (++calls > 5) return
            const value =
              read === 'state'
                ? state
                : read === 'field'
                  ? address()
                  : form().address
            await wrap(Promise.resolve())
            const country = value.country.toUpperCase()
            if (read === 'field') address.change({ country })
            else address.set({ country })
          },
        },
      )
      const onSubmit = vi.fn()
      const form = reatomForm({ address }, { onSubmit, validateOnChange: true })
      await wrap(form.submit())
      expect(onSubmit).toHaveBeenCalledWith({ address: { country: 'US' } })
      expect(calls).toBe(1)
    },
  )

  test('a validator changes another field that already passed', async () => {
    const email = reatomField('free', {
      validate: ({ state }) => (state === 'free' ? undefined : 'taken'),
    })
    const user = reatomField('Ann', {
      validate: () => void email.set('taken'),
    })
    const onSubmit = vi.fn()
    const form = reatomForm({ email, user }, { onSubmit })
    await wrap(expect(form.submit()).rejects.toThrow('taken'))
    expect(onSubmit).toHaveBeenCalledTimes(0)
  })

  test.each([false, true])(
    'user edit after normalization, same tick: %s',
    async (sameTick) => {
      const gate = Promise.withResolvers<void>()
      const seen: string[] = []
      const name: FieldAtom<string> = reatomField(' Ann ', {
        async validate({ state }) {
          seen.push(state)
          if (state === 'taken') return 'taken'
          name.set(state.trim())
          await wrap(gate.promise)
          return undefined
        },
      })
      const onSubmit = vi.fn()
      const form = reatomForm({ name }, { onSubmit })
      const submit = form.submit()
      if (!sameTick) notify()
      name.change('taken')
      gate.resolve()
      await wrap(expect(submit).rejects.toThrow('taken'))
      expect(seen).toEqual([' Ann ', 'taken'])
      expect(onSubmit).toHaveBeenCalledTimes(0)
    },
  )

  test.each([false, true])(
    'user edit while normalization resolves, late: %s',
    async (late) => {
      const gate = Promise.withResolvers<void>()
      const name: FieldAtom<string> = reatomField(' Ann ', {
        validate: ({ state }) =>
          state === 'taken'
            ? 'taken'
            : gate.promise.then(wrap(() => void name.set(state.trim()))),
      })
      const onSubmit = vi.fn()
      const form = reatomForm({ name }, { onSubmit, validateOnChange: true })
      const submit = form.submit()
      gate.resolve()
      if (late) await wrap(Promise.resolve())
      name.change('taken')
      await wrap(expect(submit).rejects.toThrow('taken'))
      expect(name()).toBe('taken')
      expect(onSubmit).toHaveBeenCalledTimes(0)
    },
  )

  test('a computed field changes during its check', async () => {
    const source = atom('free', 'source')
    const gate = Promise.withResolvers<void>()
    const email = atom('free', 'email').extend(
      withComputed(() => source()),
      withField({
        async validate({ state }) {
          await wrap(gate.promise)
          return state === 'taken' ? 'taken' : undefined
        },
      }),
    )
    const onSubmit = vi.fn()
    const form = reatomForm({ email }, { onSubmit })
    const submit = form.submit()
    source.set('taken')
    gate.resolve()
    await wrap(expect(submit).rejects.toThrow('taken'))
    expect(onSubmit).toHaveBeenCalledTimes(0)
  })

  test('a reset of a field does not let its value through', async () => {
    const { form, sent, email, hold } = setup()
    const open = hold()
    const promise = form.submit()
    await wrap(sleep())
    email.reset()
    open()
    await wrap(expect(promise).rejects.toThrow('taken'))
    expect(sent).toEqual([])
  })

  test('the last of two changes in one tick is validated', async () => {
    const { form, sent, email } = setup({ validateOnChange: true })
    email.change('free')
    email.change('taken too')
    await wrap(sleep(10))
    expect(email.validation().error).toBe('taken')
    await wrap(expect(form.submit()).rejects.toThrow('taken'))
    expect(sent).toEqual([])
  })

  test('a second trigger does not lose the result of a running check', async () => {
    const { email } = setup()
    email.validation.trigger()
    await wrap(sleep())
    email.validation.trigger()
    await wrap(sleep(10))
    expect(email.validation()).toMatchObject({
      error: 'taken',
      triggered: true,
    })
  })

  test('a corrected field passes the schema again', async () => {
    const isEqual = z
      .object({ password: z.string(), repeat: z.string() })
      .refine(({ password, repeat }) => password === repeat, {
        path: ['repeat'],
        message: 'different',
      })
    const onSubmit = vi.fn()
    const form = reatomForm(
      {
        password: reatomField('one', {
          name: 'passwords.password',
          validate: async () => void (await wrap(sleep())),
        }),
        repeat: 'two',
      },
      { name: 'passwords', schema: isEqual, onSubmit },
    )
    await wrap(expect(form.submit()).rejects.toThrow('different'))
    form.fields.password.change('two')
    await wrap(form.submit())
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  test('changes of one tick and a submit share one check', async () => {
    const { form, sent, validate, email } = setup({ validateOnChange: true })
    email.change('a')
    email.change('b')
    email.change('free')
    await wrap(form.submit())
    expect(validate.mock.calls.map(([{ state }]) => state)).toEqual(['free'])
    expect(sent).toEqual(['free'])
  })

  test('a change and a submit in one tick keep a later server error', async () => {
    const onSubmit = vi.fn(async () => {
      name.validation.errors.set([{ source: 'server', message: 'declined' }])
      throw new Error('declined')
    })
    const name = reatomField('', {
      name: 'server.name',
      validate: ({ state }) => (state ? undefined : 'empty'),
    })
    const form = reatomForm({ name }, { name: 'server', onSubmit })
    name.change('a')
    await wrap(expect(form.submit()).rejects.toThrow('declined'))
    await wrap(expect(form.submit()).rejects.toThrow('declined'))
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  test('a reset form is not stopped by an old server error', async () => {
    const name = reatomField('free', 'resetError.name')
    const onSubmit = vi.fn(async (state: { name: string }) => {
      if (state.name !== 'taken') return
      name.validation.errors.set([{ source: 'server', message: 'taken' }])
      throw new Error('taken')
    })
    const form = reatomForm(
      {
        name,
        email: reatomField('ok', {
          name: 'resetError.email',
          validate: async () => void (await wrap(sleep())),
        }),
      },
      { name: 'resetError', onSubmit },
    )
    name.change('taken')
    await wrap(sleep())
    await wrap(expect(form.submit()).rejects.toThrow('taken'))

    form.reset()
    await wrap(sleep())
    expect(name.validation.errors()).toEqual([])
    await wrap(form.submit())
    await wrap(form.submit())
    expect(onSubmit).toHaveBeenCalledTimes(3)
  })

  describe('two changes in one tick that end with the checked value', () => {
    const create = (
      isAsync: boolean,
      options: {
        validateOnChange?: boolean
        validateOnBlur?: boolean
        keepErrorOnChange?: boolean
      },
    ) => {
      const sent: Array<string> = []
      const getError = (state: string) =>
        state.includes('@') ? undefined : 'not an email'
      const email = reatomField('', {
        name: 'twice.email',
        validate: ({ state }) =>
          isAsync ? wrap(sleep()).then(() => getError(state)) : getError(state),
      })
      const form = reatomForm(
        { email },
        {
          name: 'twice',
          onSubmit: ({ email }) => void sent.push(email),
          ...options,
        },
      )
      const settle = async () => {
        await wrap(sleep(5))
        const { validating } = email.validation()
        if (validating) await wrap(validating)
      }
      const blur = () => {
        email.focus.out()
        return settle()
      }
      const input = async (text: string) => {
        email.change(text)
        email.change(text.trim())
        await wrap(settle())
      }
      return { form, email, sent, input, blur }
    }

    test.each([
      [false, { validateOnChange: true }],
      [true, { validateOnChange: true }],
      [false, { validateOnChange: true, keepErrorOnChange: true }],
      [false, { validateOnBlur: true }],
      [false, { validateOnBlur: true, keepErrorOnChange: false }],
      [true, { validateOnBlur: true, keepErrorOnChange: false }],
      [false, { keepErrorOnChange: false }],
    ])('keep an invalid value (async: %s, %o)', async (isAsync, options) => {
      const { form, email, sent, input, blur } = create(isAsync, options)
      await wrap(input('ann'))
      await wrap(blur())
      await wrap(form.submit().catch(noop))
      expect(email.validation().error).toBe('not an email')

      await wrap(input('ann '))
      if (options.validateOnChange)
        expect(email.validation().error).toBe('not an email')
      await wrap(blur())
      if (options.validateOnBlur)
        expect(email.validation().error).toBe('not an email')
      await wrap(expect(form.submit()).rejects.toThrow('not an email'))
      expect(sent).toEqual([])

      await wrap(input('ann@site '))
      await wrap(form.submit())
      await wrap(input('ann@site  '))
      await wrap(form.submit())
      expect(sent).toEqual(['ann@site', 'ann@site'])
    })

    test.each([true, false])(
      'follow `keepErrorOnChange: %s` for a server error',
      async (keepErrorOnChange) => {
        const { form, email, sent } = create(false, { keepErrorOnChange })
        email.change('ann@site')
        email.validation.trigger()
        await wrap(sleep())
        email.validation.errors.set([{ source: 'server', message: 'declined' }])

        email.change('bob@site')
        email.change('ann@site')
        await wrap(sleep())
        await wrap(form.submit().catch(noop))
        expect(sent).toEqual(keepErrorOnChange ? [] : ['ann@site'])
      },
    )

    test('keep the errors of a schema and of a validator without a field', async () => {
      const validateBeforeSubmit = vi.fn(({ email }: { email: string }) => {
        if (email === 'ann@blocked') throw new Error('blocked')
      })
      const onSubmit = vi.fn()
      const form = reatomForm(
        { email: '' },
        {
          name: 'twiceSchema',
          schema: z.object({ email: z.string().includes('@') }),
          validateOnChange: true,
          validateBeforeSubmit,
          onSubmit,
        },
      )
      const { email } = form.fields
      for (const [first, second] of [
        ['ann', 'ann'],
        ['ann ', 'ann'],
      ] as const) {
        email.change(first)
        email.change(second)
        await wrap(sleep(5))
        expect(email.validation().error).toBeTruthy()
        await wrap(expect(form.submit()).rejects.toThrow())
      }
      email.change('ann@blocked')
      await wrap(expect(form.submit()).rejects.toThrow('blocked'))
      email.change('ann@blocked ')
      email.change('ann@blocked')
      await wrap(sleep(5))
      await wrap(expect(form.submit()).rejects.toThrow('blocked'))
      expect(validateBeforeSubmit).toHaveBeenCalledTimes(2)
      expect(onSubmit).not.toHaveBeenCalled()
    })
  })

  test('a value that comes back clears a server error', async () => {
    const name = reatomField('a', { name: 'back.name', validate: () => {} })
    const onSubmit = vi.fn()
    const form = reatomForm(
      { name },
      { name: 'back', onSubmit, keepErrorOnChange: false },
    )
    name.validation.trigger()
    name.validation.errors.set([{ source: 'server', message: 'declined' }])
    await wrap(sleep())
    name.change('b')
    name.change('a')
    await wrap(sleep())
    await wrap(form.submit())
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  test('an own error with the source "schema" stops a form without a schema', async () => {
    const name = reatomField('a', { name: 'own.name', validate: () => {} })
    const form = reatomForm({ name }, { name: 'own' })
    name.validation.trigger()
    name.validation.errors.set([{ source: 'schema', message: 'declined' }])
    await wrap(expect(form.submit()).rejects.toThrow('declined'))
  })

  test('a function as a value is not called by a check', () => {
    const callback = vi.fn()
    const field = atom(() => callback, 'callback').extend(
      withField({ validate: () => undefined }),
    )
    field.validation.trigger()
    expect(callback).not.toHaveBeenCalled()
  })

  test.each([
    ['throwAbort', () => throwAbort('not now')],
    ['its controller', () => abortVar.require().abort('timeout')],
  ])('a check that aborts itself with %s runs once', async (_, abort) => {
    const validate = vi.fn(async () => {
      await wrap(Promise.resolve())
      abort()
    })
    const form = reatomForm({
      email: reatomField('', { name: 'selfAbort.email', validate }),
    })
    await wrap(expect(form.submit()).rejects.toThrow())
    expect(validate).toHaveBeenCalledTimes(1)
  })
})

describe('a validator that reads a validation', () => {
  const LIMIT = 20 // a check that repeats without an end must fail, not hang
  const reads = {
    'its own validation': (form: any) => form.fields.end.validation(),
    'its own errors': (form: any) => form.fields.end.validation.errors(),
    'the validation of the form': (form: any) => form.validation().triggered,
    'the validation of another field': (form: any) =>
      form.fields.start.validation(),
  }
  const setup = (
    read: (form: any) => unknown,
    isAsync: boolean,
    options: { validateOnChange?: boolean; validateOnBlur?: boolean },
  ) => {
    let checks = 0
    const isLate = (state: number) =>
      state < form.fields.start() ? 'late' : undefined
    const form: any = reatomForm(
      {
        start: reatomField(3, 'start'),
        end: reatomField(1, {
          name: 'end',
          validate: ({ state }: { state: number }): any => {
            if (++checks > LIMIT) return undefined
            read(form)
            const error = isLate(state)
            return isAsync ? wrap(sleep()).then(() => error) : error
          },
        }),
      },
      { name: 'form', ...(options as object) },
    )
    return { form, count: () => checks }
  }
  const cases = Object.entries(reads).flatMap(([name, read]) =>
    [false, true].flatMap((isAsync) =>
      [false, true].map((isSubscribed) => ({
        name: `${name}, async: ${isAsync}, subscribed: ${isSubscribed}`,
        read,
        isAsync,
        isSubscribed,
      })),
    ),
  )

  describe.each(cases)('$name', ({ read, isAsync, isSubscribed }) => {
    const start = (options: object = {}) => {
      const result = setup(read, isAsync, options)
      if (isSubscribed) result.form.validation.subscribe(() => {})
      return result
    }
    const submit = (form: any) => void form.submit().catch(noop)

    test.each([
      { value: 2, errors: 1 },
      { value: 5, errors: 0 },
    ])('checks the value $value', async ({ value, errors }) => {
      const expectErrors = (form: any) =>
        expect(form.fields.end.validation.errors()).toHaveLength(errors)

      const onSubmit = start()
      onSubmit.form.fields.end.change(value)
      submit(onSubmit.form)
      await wrap(sleep(10))
      expect(onSubmit.count()).toBe(1)

      const onLaterSubmit = start()
      onLaterSubmit.form.fields.end.change(value)
      await wrap(sleep())
      submit(onLaterSubmit.form)
      await wrap(sleep(10))
      expect(onLaterSubmit.count()).toBe(1)
      expectErrors(onLaterSubmit.form)

      const onDoubleClick = start()
      onDoubleClick.form.fields.end.change(value)
      submit(onDoubleClick.form)
      submit(onDoubleClick.form)
      await wrap(sleep(10))
      expect(onDoubleClick.count()).toBeLessThanOrEqual(2)

      const onChange = start({ validateOnChange: true })
      onChange.form.fields.end.change(value)
      await wrap(sleep(10))
      expect(onChange.count()).toBe(1)
      expectErrors(onChange.form)

      const onBlur = start({ validateOnBlur: true })
      onBlur.form.fields.end.change(value)
      onBlur.form.fields.end.focus.in()
      onBlur.form.fields.end.focus.out()
      await wrap(sleep(10))
      expect(onBlur.count()).toBe(1)
      expectErrors(onBlur.form)
    })
  })

  test('is checked again when another value that it reads changes', async () => {
    const { form, count } = setup(
      reads['the validation of the form'],
      false,
      {},
    )
    form.validation.subscribe(() => {})
    form.fields.end.validation.trigger()
    await wrap(sleep())
    expect(form.fields.end.validation().error).toBe('late')
    form.fields.start.set(0)
    await wrap(sleep())
    expect(form.fields.end.validation().error).toBe(undefined)
    expect(count()).toBe(2)
  })

  test.each([
    ['the form, sync', false, 3, (form: any) => form.validation()],
    ['the form, async', true, 4, (form: any) => form.validation()],
    [
      'each other, async',
      true,
      4,
      (form: any, other: string) => form.fields[other].validation(),
    ],
  ])('two fields that read %s', async (_, isAsync, count, read) => {
    let checks = 0
    const create = (name: string, other: string) =>
      reatomField('', {
        name,
        validate: (): any => {
          if (++checks <= LIMIT) read(form, other)
          return isAsync ? wrap(sleep()).then(() => 'wrong') : 'wrong'
        },
      })
    const form: any = reatomForm(
      { first: create('first', 'second'), second: create('second', 'first') },
      'form',
    )
    form.validation.subscribe(() => {})
    form.submit().catch(noop)
    await wrap(sleep(10))
    // The first async check publishes both a pending and a settled state.
    expect(checks).toBe(count)
    expect(form.validation().errors).toHaveLength(2)
  })

  test('a circle of three async fields', async () => {
    let checks = 0
    const create = (name: string, next: string) =>
      reatomField('', {
        name,
        validate: (): any => {
          if (++checks <= LIMIT) {
            form.fields[name].validation()
            form.fields[next].validation()
          }
          return wrap(sleep()).then(() => 'wrong')
        },
      })
    const form: any = reatomForm(
      { a: create('a', 'b'), b: create('b', 'c'), c: create('c', 'a') },
      'form',
    )
    form.submit().catch(noop)
    await wrap(sleep(10))
    expect(checks).toBe(6)
    expect(form.validation().errors).toHaveLength(3)
  })

  test.each([
    [false, false],
    [false, true],
    [true, false],
  ])('fields with rules for each other, async: %s, %s', async (...isAsync) => {
    let checks = 0
    const onSubmit = vi.fn(async () => {})
    const give = (index: number, error?: string): any =>
      isAsync[index] ? wrap(sleep()).then(() => error) : error
    const create = () => {
      const form: any = reatomForm(
        {
          a: reatomField(1, {
            name: 'a',
            validate: ({ state }) => {
              const { b } = form.fields
              const isLate =
                ++checks <= LIMIT && b.validation().triggered && state < b()
              return give(0, isLate ? 'late' : undefined)
            },
          }),
          b: reatomField(2, {
            name: 'b',
            validate: () => {
              const isFirst =
                ++checks <= LIMIT && !form.fields.a.validation().triggered
              return give(1, isFirst ? 'a first' : undefined)
            },
          }),
        },
        { name: 'form', onSubmit },
      )
      return form
    }
    const form = create()
    form.fields.a.validation.trigger()
    await wrap(sleep(5))
    form.fields.b.validation.trigger()
    await wrap(sleep(10))
    await wrap(expect(form.submit()).rejects.toThrow('late'))
    expect(onSubmit).toBeCalledTimes(0)
    expect(checks).toBeLessThan(10)
  })

  test('a circle of two async fields and a sync one keeps its rules', async () => {
    let checks = 0
    const onSubmit = vi.fn(async () => {})
    const isDone = (name: string) =>
      ++checks > LIMIT * 2 || form.fields[name].validation().triggered
    const form: any = reatomForm(
      {
        a: reatomField(1, {
          name: 'a',
          validate: async ({ state }) =>
            isDone('b') && state < form.fields.b() ? 'late' : undefined,
        }),
        b: reatomField(2, {
          name: 'b',
          validate: async () => (isDone('c') ? undefined : 'wait'),
        }),
        c: reatomField(3, {
          name: 'c',
          validate: () => (isDone('a') ? undefined : 'wait'),
        }),
      },
      { name: 'form', onSubmit },
    )
    for (const name of ['c', 'a', 'b']) {
      form.fields[name].validation.trigger()
      await wrap(sleep(4))
    }
    await wrap(expect(form.submit()).rejects.toThrow('late'))
    expect(onSubmit).toBeCalledTimes(0)
    expect(checks).toBeLessThan(LIMIT)
  })

  test.each(['before', 'after'])(
    'a change that waits %s a check of another field is not lost',
    async (when) => {
      let checks = 0
      const onSubmit = vi.fn(async () => {})
      const start = reatomField(1, 'start')
      const end: FieldAtom<number> = reatomField(2, {
        name: 'end',
        validate: async ({ state }) => {
          if (++checks > LIMIT) return undefined
          peer.validation()
          return state < start() ? 'late' : undefined
        },
      })
      const peer: FieldAtom<number> = reatomField(0, {
        name: 'peer',
        validate: async () => {
          if (++checks <= LIMIT) end.validation()
          return undefined
        },
      })
      const form = reatomForm({ start, end, peer }, { name: 'form', onSubmit })
      end.validation.trigger()
      if (when === 'after') await wrap(sleep(4))
      start.set(3)
      peer.validation.trigger()
      await wrap(sleep(10))
      await wrap(form.submit().catch(noop))
      expect(onSubmit).toBeCalledTimes(0)
      expect(end.validation().error).toBe('late')
      expect(checks).toBeLessThan(LIMIT)
    },
  )

  test('a finished async check keeps its error while another one runs', async () => {
    let checks = 0
    const onSubmit = vi.fn(async () => {})
    const end: FieldAtom<number> = reatomField(1, {
      name: 'end',
      validate: async ({ state }) =>
        ++checks <= LIMIT && !start.validation().validating && state < start()
          ? 'late'
          : undefined,
    })
    const isReady = computed(() => end.validation().triggered, 'isReady')
    const start: FieldAtom<number> = reatomField(2, {
      name: 'start',
      validate: async () =>
        ++checks <= LIMIT && !isReady() ? 'end first' : undefined,
    })
    const form = reatomForm({ end, start }, { name: 'form', onSubmit })
    end.validation.trigger()
    await wrap(sleep(5))
    start.validation.trigger()
    await wrap(sleep(5))
    await wrap(expect(form.submit()).rejects.toThrow('late'))
    expect(onSubmit).toBeCalledTimes(0)
    expect(checks).toBeLessThan(LIMIT)
  })

  test('an async check follows the async result of another field', async () => {
    let checks = 0
    const start = reatomField(3, { name: 'start', validate: async () => {} })
    const end = reatomField(2, {
      name: 'end',
      validate: async ({ state }) =>
        ++checks <= LIMIT && start.validation().triggered && state < start()
          ? 'late'
          : undefined,
    })
    reatomForm({ start, end }, 'form')
    end.validation.trigger()
    await wrap(sleep(4))
    expect(end.validation().error).toBe(undefined)
    start.validation.trigger()
    await wrap(sleep(10))
    expect(end.validation().error).toBe('late')
    expect(checks).toBeLessThan(LIMIT)
  })

  test.each([
    [3, true],
    [3, false],
    [0, true],
    [0, false],
  ])(
    'two async rules that need each other, start %i, computed %s',
    async (date, indirect) => {
      let calls = 0
      const onSubmit = vi.fn(async () => {})
      const end: FieldAtom<number> = reatomField(1, {
        validate: async ({ state }) => {
          if (++calls > LIMIT) return 'loop'
          return start.validation().triggered && state < start()
            ? 'late'
            : undefined
        },
      })
      const ready = computed(() => end.validation().triggered, 'ready')
      const start: FieldAtom<number> = reatomField(date, {
        validate: async () => {
          if (++calls > LIMIT) return 'loop'
          const triggered = indirect ? ready() : end.validation().triggered
          return triggered ? undefined : 'end first'
        },
      })
      const form = reatomForm(
        { start, end },
        { validateOnBlur: true, onSubmit },
      )
      for (const field of date ? [end, start] : [start, end]) {
        field.focus.out()
        notify()
        while (form.validation().validating)
          await wrap(form.validation().validating!)
      }
      if (date) await wrap(expect(form.submit()).rejects.toThrow('late'))
      else await wrap(form.submit())
      expect(onSubmit).toBeCalledTimes(date ? 0 : 1)
      expect(calls).toBeLessThan(LIMIT)
    },
  )

  test('a change in the same tick as a dependent check', async () => {
    const end: FieldAtom<number> = reatomField(1, {
      validate: async ({ state }) =>
        !start.validation().validating && state < start() ? 'late' : undefined,
    })
    const ready = computed(() => end.validation().triggered, 'ready')
    const start = reatomField(0, {
      validate: async () => (ready() ? undefined : 'end first'),
    })
    const onSubmit = vi.fn()
    const form = reatomForm({ end, start }, { onSubmit })
    await wrap(end.validation.trigger().validating!)
    start.change(2)
    await wrap(start.validation.trigger().validating!)
    await wrap(expect(form.submit()).rejects.toThrow('late'))
    expect(onSubmit).toHaveBeenCalledTimes(0)
  })

  test('follows the validation of another field through a computed', async () => {
    const first: FieldAtom<string> = reatomField('', {
      name: 'first',
      validate: () => (isReady() ? undefined : 'wait for the second'),
    })
    const form = reatomForm(
      {
        first,
        second: reatomField('', { name: 'second', validate: () => undefined }),
      },
      'form',
    )
    const isReady = computed(
      (): boolean => form.validation().triggered,
      'isReady',
    )
    first.validation.trigger()
    await wrap(sleep())
    expect(first.validation().error).toBe('wait for the second')
    form.fields.second.validation.trigger()
    await wrap(sleep())
    expect(first.validation().error).toBe(undefined)
  })

  test('follows a value next to its own validation, until an abort', async () => {
    let checks = 0
    const start = reatomField(1, 'start')
    const limit = computed(
      () => (end.validation().validating ? 0 : start()),
      'limit',
    )
    const end: FieldAtom<number> = reatomField(2, {
      name: 'end',
      validate: ({ state }) => {
        if (++checks > LIMIT) return undefined
        return state < limit() ? 'late' : undefined
      },
    })
    const onSubmit = vi.fn(async () => {})
    const form = reatomForm({ start, end }, { name: 'form', onSubmit })
    end.validation.trigger()
    await wrap(sleep())
    start.set(3)
    await wrap(sleep())
    await wrap(expect(form.submit()).rejects.toThrow('late'))
    expect(onSubmit).toBeCalledTimes(0)
    expect(checks).toBe(2)

    expect(isConnected(limit)).toBe(true)
    end.validation.trigger.abort('test')
    await wrap(sleep())
    for (const each of [limit, start, end.validation])
      expect(isConnected(each)).toBe(false)
  })
})

test('a double click with a validator that reads the form keeps the error', async () => {
  let checks = 0
  const onSubmit = vi.fn(async () => {})
  const form: any = reatomForm(
    {
      email: reatomField('taken', {
        name: 'email',
        validate: async () => {
          if (++checks <= 20) form.validation()
          await wrap(sleep())
          return 'taken'
        },
      }),
    },
    { name: 'form', onSubmit },
  )
  form.validation.subscribe(() => {})
  const first = form.submit().catch(noop)
  const second = form.submit().catch(noop)
  await wrap(Promise.all([first, second]))
  expect(onSubmit).not.toHaveBeenCalled()
  expect(form.fields.email.validation().error).toBe('taken')
  expect(checks).toBe(2)
})

test('a check that starts again keeps the finished checks of other fields', async () => {
  const start = reatomField(1, 'start')
  const end = reatomField(2, {
    name: 'end',
    validate: ({ state }) => (state >= start() ? undefined : 'late'),
  })
  const other = reatomField('a', {
    name: 'other',
    validate: ({ state }): any =>
      state === 'a' ? wrap(sleep(10)).then(() => undefined) : undefined,
  })
  const onSubmit = vi.fn(async () => {})
  const form = reatomForm({ start, end, other }, { name: 'form', onSubmit })

  const validation = form.validation.trigger()
  await wrap(sleep(3))
  other.change('b')
  await wrap(validation)
  start.change(3)
  await wrap(sleep(1))
  expect(end.validation().error).toBe('late')
  await wrap(expect(form.submit()).rejects.toThrow('late'))
  expect(onSubmit).toBeCalledTimes(0)
})

describe('validation that reads another field stays reactive', () => {
  const setup = (password: string, isAsync: boolean) => {
    const passwordField = reatomField(password)
    const validate = vi.fn(({ state }: { state: string }) => {
      const error = passwordField() === state ? undefined : 'mismatch'
      return isAsync ? wrap(sleep()).then(() => error) : error
    })
    const repeat = reatomField('a', { validate, validateOnBlur: true })
    const onSubmit = vi.fn()
    const form = reatomForm({ password: passwordField, repeat }, { onSubmit })
    const submit = () => wrap(form.submit().catch(noop))
    return { form, repeat, validate, onSubmit, submit }
  }

  const cases: Record<
    string,
    (model: ReturnType<typeof setup>) => Promise<unknown>
  > = {
    'one submit': ({ submit }) => submit(),
    'two submits': async ({ submit }) => {
      await wrap(submit())
      await wrap(submit())
    },
    'three submits': async ({ submit }) => {
      await wrap(submit())
      await wrap(submit())
      await wrap(submit())
    },
    'an aborted submit': async ({ form, submit }) => {
      await wrap(submit())
      form.submit.abort()
      await wrap(sleep())
    },
    'a reset between submits': async ({ form, submit }) => {
      await wrap(submit())
      form.reset()
      await wrap(sleep())
      await wrap(submit())
      await wrap(submit())
    },
    'two blurs': async ({ repeat }) => {
      repeat.focus.out()
      await wrap(sleep(5))
      repeat.focus.out()
      await wrap(sleep(5))
    },
  }

  for (const isAsync of [false, true])
    for (const [name, act] of Object.entries(cases)) {
      const title = `${name}, ${isAsync ? 'async' : 'sync'}`

      test(`${title}: a new mismatch blocks submit`, async () => {
        const model = setup('a', isAsync)
        await wrap(act(model))
        model.onSubmit.mockClear()

        model.form.fields.password.change('b')
        await wrap(sleep(5))
        await wrap(model.submit())

        expect(model.onSubmit).not.toHaveBeenCalled()
        expect(model.form.submit.error()?.message).toBe('mismatch')
      })

      test(`${title}: a corrected mismatch does not block submit`, async () => {
        const model = setup('b', isAsync)
        await wrap(act(model))
        expect(model.onSubmit).not.toHaveBeenCalled()

        model.form.fields.password.change('a')
        await wrap(sleep(5))
        await wrap(model.submit())

        expect(model.onSubmit).toHaveBeenCalledTimes(1)
      })
    }

  test('an item of a field array', async () => {
    const limit = reatomField(1)
    const onSubmit = vi.fn()
    const form = reatomForm(
      {
        limit,
        items: reatomFieldArray([1], {
          create: (count: number) =>
            reatomField(count, {
              validate: ({ state }) => (state > limit() ? 'limit' : undefined),
            }),
        }),
      },
      { onSubmit },
    )

    await wrap(form.submit())
    await wrap(form.submit())
    onSubmit.mockClear()

    limit.change(0)
    await wrap(sleep())
    await wrap(form.submit().catch(noop))
    expect(onSubmit).not.toHaveBeenCalled()

    limit.change(1)
    await wrap(sleep())
    await wrap(form.submit())
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  test('unchanged fields are not validated again', async () => {
    const other = reatomField('')
    const validate = vi.fn(async () => {
      other()
      name.value()
    })
    const name: FieldAtom<string> = reatomField('', { validate })
    const form = reatomForm({ other, name })

    await wrap(form.submit())
    await wrap(form.submit())
    expect(validate).toHaveBeenCalledTimes(1)

    other.change('new')
    await wrap(form.submit())
    expect(validate).toHaveBeenCalledTimes(2)
  })

  test('fields that read the validation of each other do not loop', async () => {
    const validate = vi.fn((other: FieldAtom) => other.validation().error)
    const a: FieldAtom<string> = reatomField('', {
      validate: () => validate(b),
    })
    const b: FieldAtom<string> = reatomField('', {
      validate: () => validate(a),
    })
    const form = reatomForm({ a, b })
    form.validation.subscribe()

    await wrap(form.submit())
    const calls = validate.mock.calls.length
    await wrap(form.submit())

    expect(validate).toHaveBeenCalledTimes(calls)
  })

  test('an atom that throws and recovers', async () => {
    const text = atom('1', 'text')
    const parsed = computed(() => {
      if (text() === '') throw new Error('empty')
      return Number(text())
    }, 'parsed')
    const field = reatomField(0, { validate: () => void parsed() })
    const form = reatomForm({ field })

    await wrap(form.submit())
    await wrap(form.submit())
    text.set('')
    await wrap(form.submit().catch(noop))
    await wrap(form.submit().catch(noop))
    expect(form.submit.error()?.message).toBe('empty')

    text.set('1')
    await wrap(form.submit())
    expect(form.validation().errors).toEqual([])
  })

  test('an unchanged submit reads a shared rule once per pass', async () => {
    let reads = 0
    const limit = atom(2, 'limit').extend(
      withMiddleware(
        () =>
          (next, ...args) => {
            reads++
            return next(...args)
          },
        'read',
      ),
    )
    const item = () =>
      reatomField(1, {
        validate: ({ state }) => (state > limit() ? 'too many' : undefined),
      })
    const form = reatomForm({ a: item(), b: item(), c: item() })
    await wrap(form.submit())
    reads = 0
    await wrap(form.submit())
    expect(reads).toBe(2)

    limit.set(0)
    await wrap(expect(form.submit()).rejects.toThrow('too many'))
    expect(form.validation().errors).toHaveLength(3)
  })

  test('a computed with an equal result does not start the check again', async () => {
    const role = reatomField('owner')
    const isAllowed = computed(() => role() !== 'guest', 'isAllowed')
    const field = reatomField('', {
      validate: () => (isAllowed() ? undefined : 'forbidden'),
    })
    const onSubmit = vi.fn()
    const form = reatomForm({ role, field }, { onSubmit })
    await wrap(form.submit())
    await wrap(form.submit())
    onSubmit.mockClear()

    field.validation.errors.set([{ source: 'server', message: 'declined' }])
    role.change('editor')
    await wrap(form.submit().catch(noop))
    expect(onSubmit).not.toHaveBeenCalled()
    expect(form.submit.error()?.message).toBe('declined')

    role.change('guest')
    await wrap(form.submit().catch(noop))
    expect(form.submit.error()?.message).toBe('forbidden')
  })

  test('atoms that depend on each other', async () => {
    const gross: Atom<number> = atom(4, 'gross').extend(
      withComputed(() => net() * 2),
    )
    const net: Atom<number> = atom(2, 'net').extend(
      withComputed(() => gross() / 2),
    )
    const validate = vi.fn(() => void net())
    const form = reatomForm({ field: reatomField('', { validate }) })

    await wrap(form.submit())
    await wrap(form.submit())
    expect(validate).toHaveBeenCalledTimes(1)
  })

  test('an action that validate has read is not called', async () => {
    const email = reatomField('ann@site')
    const repeat = reatomField('ann@site', {
      validate: () => void getCalls(email.change),
    })
    const onSubmit = vi.fn()
    const form = reatomForm({ email, repeat }, { onSubmit })

    await wrap(form.submit())
    await wrap(form.submit())

    expect(email()).toBe('ann@site')
    expect(onSubmit).toHaveBeenCalledTimes(2)
  })

  for (const read of ['query', 'data'] as const)
    test(`a query that validate does not need anymore is not started, reads the ${read}`, async () => {
      const key = atom('', 'key')
      const request = vi.fn(async () => {})
      const query = computed(async () => {
        key()
        await wrap(request())
        return true
      }, 'query').extend(withAsyncData({ initState: true }))
      const field = reatomField('', {
        validateOnBlur: true,
        validate: async ({ focus }) => {
          if (!focus.active) return
          if (read === 'query') await wrap(query())
          else query.data()
        },
      })
      const form = reatomForm({ field })

      field.focus.in()
      await wrap(form.submit())
      await wrap(form.submit())
      key.set('new')
      field.focus.out()
      await wrap(sleep())

      expect(request).toHaveBeenCalledTimes(1)
    })

  test.each([false, true])(
    'an edit of another field while a repeated submit waits, async: %s',
    async (isAsync) => {
      const start = reatomField(1)
      const end = reatomField(2, {
        validate: ({ state }): any => {
          const error = state < start() ? 'late' : undefined
          return isAsync ? wrap(sleep()).then(() => error) : error
        },
      })
      const gate = Promise.withResolvers<void>()
      const email = reatomField('fast', {
        validate: async ({ state }) => {
          if (state === 'slow') await wrap(gate.promise)
        },
      })
      const onSubmit = vi.fn()
      const form = reatomForm({ start, end, email }, { onSubmit })
      await wrap(form.submit())
      onSubmit.mockClear()

      email.change('slow')
      await wrap(sleep())
      const submit = form.submit().catch(noop)
      await wrap(sleep())
      start.change(3)
      gate.resolve()
      await wrap(submit)

      expect(onSubmit).not.toHaveBeenCalled()
      expect(form.submit.error()?.message).toBe('late')
    },
  )

  test('a check that a later check makes outdated runs again before the submit', async () => {
    const start = reatomField(3, { validate: () => undefined })
    const end = reatomField(2, {
      validate: ({ state }) =>
        start.validation().triggered && state < start() ? 'late' : undefined,
    })
    const onSubmit = vi.fn()
    const form = reatomForm({ end, start }, { onSubmit })

    await wrap(form.submit().catch(noop))

    expect(onSubmit).not.toHaveBeenCalled()
    expect(form.submit.error()?.message).toBe('late')
  })

  test('a blur during a new async check does not let an invalid value through', async () => {
    const password = reatomField('b')
    const repeat = reatomField('a', {
      validateOnBlur: true,
      validate: async ({ state }) => {
        const isEqual = password() === state
        await wrap(sleep(5))
        return isEqual ? undefined : 'mismatch'
      },
    })
    const onSubmit = vi.fn()
    const form = reatomForm({ password, repeat }, { onSubmit })

    await wrap(form.submit().catch(noop))
    await wrap(form.submit().catch(noop))
    password.change('c')
    await wrap(sleep())
    const submit = form.submit().catch(noop)
    await wrap(sleep())
    repeat.focus.out()
    await wrap(submit)

    expect(onSubmit).not.toHaveBeenCalled()
    expect(form.submit.error()?.message).toBe('mismatch')
  })

  for (const isAsync of [false, true])
    for (const isSubscribed of [false, true])
      test(`a validator that reads its form and returns an error, async: ${isAsync}, subscribed: ${isSubscribed}`, async () => {
        const other = reatomField('')
        const validate = vi.fn((): any => {
          if (validate.mock.calls.length > 60)
            throw new Error('Too many checks')
          form.validation()
          const error = other() ? undefined : 'invalid'
          return isAsync ? wrap(sleep()).then(() => error) : error
        })
        const onSubmit = vi.fn()
        const form = reatomForm(
          { other, field: reatomField('', { validate }) },
          { onSubmit },
        )
        if (isSubscribed) form.validation.subscribe()

        for (let i = 0; i < 3; i++) await wrap(form.submit().catch(noop))
        await wrap(sleep(5))
        expect(validate).toHaveBeenCalledTimes(1)
        expect(onSubmit).not.toHaveBeenCalled()
        expect(form.submit.error()?.message).toBe('invalid')

        other.change('new')
        await wrap(form.submit())
        await wrap(sleep(5))
        expect(validate.mock.calls.length).toBeLessThan(15)
        expect(onSubmit).toHaveBeenCalledTimes(1)
      })
})

describe('items added to a field array get the form options', () => {
  const required = ({ state }: { state: string }) =>
    state ? undefined : 'required'
  const blur = async (field: FieldAtom<string>) => {
    field.focus.in()
    field.focus.out()
    await wrap(sleep())
    return field.validation.errors().map(({ message }) => message)
  }

  test('a field', async () => {
    const form = reatomForm(
      {
        tags: reatomFieldArray({
          initState: [''],
          create: (tag: string, name) =>
            reatomField(tag, { name, validate: required }),
        }),
      },
      { name: 'form', validateOnBlur: true },
    )
    const { tags } = form.fields
    const added = tags.create('')
    expect(await wrap(blur(tags.array()[0]!))).toEqual(['required'])
    expect(await wrap(blur(added))).toEqual(['required'])

    form.reset()
    expect(await wrap(blur(tags.array()[0]!))).toEqual(['required'])
  })

  test('fields of a record and of a nested array', async () => {
    const form = reatomForm(
      {
        people: reatomFieldArray({
          create: (person: string, name) => ({
            name: reatomField(person, { name, validate: required }),
            phones: reatomFieldArray({
              initState: [''],
              create: (phone: string, name) =>
                reatomField(phone, { name, validate: required }),
            }),
          }),
        }),
      },
      { name: 'form', validateOnBlur: true },
    )
    const person = form.fields.people.create('')
    const phone = person.phones.create('')
    expect(await wrap(blur(person.name))).toEqual(['required'])
    expect(await wrap(blur(person.phones.array()[0]!))).toEqual(['required'])
    expect(await wrap(blur(phone))).toEqual(['required'])
  })

  test('own options of the field win', async () => {
    const form = reatomForm(
      {
        tags: reatomFieldArray({
          create: (tag: string, name) =>
            reatomField(tag, {
              name,
              validate: required,
              validateOnBlur: false,
            }),
        }),
      },
      { name: 'form', validateOnBlur: true },
    )
    const added = form.fields.tags.create('')
    expect(await wrap(blur(added))).toEqual([])
  })

  test('the schema checks each field once', async () => {
    const check = vi.fn((value: string) => value.length > 0)
    const form = reatomForm(
      { tags: ['first'] },
      {
        name: 'form',
        validateOnBlur: true,
        schema: z.object({ tags: z.array(z.string().refine(check, 'empty')) }),
      },
    )
    const { tags } = form.fields
    const added = tags.create('')
    check.mockClear()
    expect(await wrap(blur(tags.array()[0]!))).toEqual([])
    expect(check).toBeCalledTimes(2) // one time for each tag
    check.mockClear()
    expect(await wrap(blur(added))).toEqual(['empty'])
    expect(check).toBeCalledTimes(2)
  })

  test('a field that the list rejects stays as it is', () => {
    const external = reatomField('', { validate: required })
    const tags = reatomFieldArray({ create: (_: string) => external })
    reatomForm({ tags }, { name: 'form', validateOnBlur: true })
    // One node cannot be in the list two times.
    expect(() => tags.createMany([['a'], ['b']])).toThrow()
    expect(external.options().validateOnBlur).toBe(undefined)
  })
})

describe('a blur while a submit waits for an async schema', () => {
  const setup = ({
    isAsync = true,
    validateBeforeSubmit,
  }: {
    isAsync?: boolean
    validateBeforeSubmit?: () => Promise<void>
  } = {}) => {
    let taken = 'taken'
    const onSubmit = vi.fn()
    // A held check ends only when the test calls `open`, not after some time.
    let gate: undefined | PromiseWithResolvers<void>
    const hold = () => (gate = Promise.withResolvers<void>()).resolve
    const check = async <T>(result: T) => {
      await (gate ? gate.promise : sleep(5))
      return result
    }
    const form = reatomForm(
      { name: 'free', city: '' },
      {
        validateOnBlur: true,
        validateBeforeSubmit,
        schema: {
          '~standard': {
            version: 1,
            vendor: 'test',
            validate: (value: any) => {
              const result =
                value.name === taken
                  ? { issues: [{ message: 'taken', path: ['name'] }] }
                  : { value }
              return isAsync ? check(result) : result
            },
          },
        },
        onSubmit,
      },
    )
    const { name, city } = form.fields
    const messages = () => name.validation.errors().map((e) => e.message)
    const setTaken = (value: string) => (taken = value)
    return { form, name, city, onSubmit, messages, setTaken, hold }
  }

  test('the form is sent once', async () => {
    const { form, name, city, onSubmit, hold } = setup()
    const open = hold()

    const submit = form.submit()
    await wrap(sleep())
    name.focus.out()
    await wrap(sleep())
    city.focus.out()
    open()
    await wrap(submit)

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(form.submitted()).toBe(true)
  })

  test('an invalid form is not sent and shows the message', async () => {
    const { form, name, onSubmit, messages, hold } = setup()
    const open = hold()

    name.change('taken')
    const submit = form.submit().catch(noop)
    await wrap(sleep())
    name.focus.out()
    open()
    await wrap(submit)

    expect(onSubmit).not.toHaveBeenCalled()
    expect(form.submit.error()?.message).toBe('taken')
    expect(messages()).toEqual(['taken'])
  })

  test.each([
    { value: 'taken', expected: ['taken'] },
    { value: 'other', expected: [] },
  ])(
    'a blur after an edit cancels the submit and checks $value',
    async ({ value, expected }) => {
      const { form, name, onSubmit, messages, hold } = setup()
      const open = hold()
      const submit = form.submit()
      name.change(value)
      name.focus.out()
      notify()
      open()
      await wrap(expect(submit).rejects.toMatchObject({ name: 'AbortError' }))
      expect(onSubmit).toHaveBeenCalledTimes(0)
      expect(form.submitted()).toBe(false)
      expect(messages()).toEqual(expected)
    },
  )

  test('a check by hand uses a rule that has changed during the submit', async () => {
    const { form, name, onSubmit, messages, setTaken, hold } = setup()
    const open = hold()

    const submit = form.submit().catch(noop)
    await wrap(sleep())
    setTaken('free')
    name.validation.trigger()
    open()
    await wrap(submit)
    await wrap(sleep(10))

    expect(onSubmit).not.toHaveBeenCalled()
    expect(messages()).toEqual(['taken'])
  })

  test.each(['abort, blur', 'blur, abort', 'reset, blur'])(
    'the blur is still checked if the submit stops: %s',
    async (order) => {
      const { form, name, onSubmit, messages, setTaken, hold } = setup()
      const open = hold()
      setTaken('free')

      const submit = form.submit().catch(noop)
      if (order === 'abort, blur') form.submit.abort()
      if (order === 'reset, blur') form.reset()
      name.focus.out()
      if (order === 'blur, abort') {
        await wrap(sleep())
        form.submit.abort()
      }
      open()
      await wrap(submit)
      await wrap(sleep(10))

      expect(onSubmit).not.toHaveBeenCalled()
      expect(messages()).toEqual(['taken'])
    },
  )

  test('a second submit after the blur is sent', async () => {
    const { form, name, onSubmit, hold } = setup()
    const open = hold()

    const first = form.submit().catch(noop)
    await wrap(sleep())
    name.focus.out()
    await wrap(sleep())
    const second = form.submit()
    open()
    await wrap(Promise.all([first, second]))

    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  test('a successful submit does not leave an error on the reset form', async () => {
    const onSubmit = vi.fn()
    const gate = Promise.withResolvers<void>()
    const form = reatomForm(
      { name: '' },
      {
        validateOnBlur: true,
        resetOnSubmit: true,
        schema: {
          '~standard': {
            version: 1,
            vendor: 'test',
            validate: (value: any) =>
              value.name
                ? gate.promise.then(() => ({ value }))
                : { issues: [{ message: 'required', path: ['name'] }] },
          },
        },
        onSubmit,
      },
    )
    const { name } = form.fields
    name.change('Ann')
    const submit = form.submit()
    await wrap(sleep())
    name.focus.out()
    gate.resolve()
    await wrap(submit)
    await wrap(sleep(10))

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(name()).toBe('')
    expect(name.validation.errors()).toEqual([])
  })

  test('a blur during validateBeforeSubmit is checked at once', async () => {
    const gate = Promise.withResolvers<void>()
    const { form, name, messages, setTaken } = setup({
      validateBeforeSubmit: () => gate.promise,
    })

    const submit = form.submit()
    await wrap(sleep(10))
    setTaken('free')
    name.focus.out()
    await wrap(sleep(10))
    expect(form.submit.pending()).toBe(1)
    expect(messages()).toEqual(['taken'])
    gate.resolve()
    await wrap(submit)
  })

  test('a blur after a submit does not cancel a newer check', async () => {
    const { form, name } = setup()

    await wrap(form.submit())
    name.focus.out()
    notify()
    const result = await wrap(form.validation.triggerSchemaValidation())

    expect(result).toEqual({ value: { name: 'free', city: '' } })
  })

  test.each([0, 1, 2, 3, 4, 5, 6])(
    'a second submit at the end of the first schema run is sent, ticks: %s',
    async (ticks) => {
      const { form, name, onSubmit, hold } = setup()

      const openFirst = hold()
      const first = form.submit().catch(noop)
      await wrap(sleep())
      openFirst()
      const openSecond = hold()
      for (let i = 0; i < ticks; i++) await wrap(Promise.resolve())
      onSubmit.mockClear()
      const second = form.submit().catch(noop)
      await wrap(sleep())
      name.focus.out()
      notify()
      openSecond()
      await wrap(Promise.all([first, second]))

      expect(onSubmit).toHaveBeenLastCalledWith({ name: 'free', city: '' })
      expect(form.submit.error()).toBe(undefined)
      expect(form.submitted()).toBe(true)
    },
  )

  test('a later edit of another field does not lose the check of the blur', async () => {
    const { form, name, city, messages, hold } = setup()
    const open = hold()

    const submit = form.submit().catch(noop)
    name.change('taken')
    name.focus.out()
    notify()
    city.change('L')
    open()
    await wrap(submit)

    expect(messages()).toEqual(['taken'])
  })

  test.each(['reset', 'abort', 'reject'])(
    'a blur after a stopped submit does not cancel a newer check: %s',
    async (way) => {
      let isBroken = way === 'reject'
      const form = reatomForm(
        { name: 'free' },
        {
          validateOnBlur: true,
          schema: {
            '~standard': {
              version: 1,
              vendor: 'test',
              validate: async (value: any) => {
                await sleep()
                if (isBroken) throw new Error('offline')
                return { value }
              },
            },
          },
        },
      )
      const submit = form.submit().catch(noop)
      await wrap(sleep())
      if (way === 'reset') form.reset()
      if (way === 'abort') form.submit.abort()
      await wrap(submit)
      isBroken = false
      await wrap(sleep())
      form.fields.name.focus.out()
      notify()
      const result = await wrap(form.validation.triggerSchemaValidation())

      expect(result).toEqual({ value: { name: 'free' } })
    },
  )

  test('a newer check by hand is not cancelled by the blur before it', async () => {
    const { form, name, hold } = setup()
    const open = hold()

    const submit = form.submit().catch(noop)
    await wrap(sleep())
    name.focus.out()
    await wrap(sleep())
    const check = form.validation.triggerSchemaValidation()
    await wrap(submit)
    open()

    expect(await wrap(check)).toEqual({ value: { name: 'free', city: '' } })
  })

  test('a blur of a list item leaves no error on the reset form', async () => {
    const gate = Promise.withResolvers<void>()
    const form = reatomForm(
      { name: '', tags: reatomFieldArray(['a']) },
      {
        validateOnBlur: true,
        resetOnSubmit: true,
        schema: {
          '~standard': {
            version: 1,
            vendor: 'test',
            validate: (value: any) =>
              value.name
                ? gate.promise.then(() => ({ value }))
                : { issues: [{ message: 'required', path: ['name'] }] },
          },
        },
      },
    )
    form.fields.name.change('Ann')
    const submit = form.submit()
    await wrap(sleep())
    form.fields.tags.array()[0]!.focus.out()
    gate.resolve()
    await wrap(submit)
    await wrap(sleep(10))

    expect(form.fields.name()).toBe('')
    expect(form.fields.name.validation.errors()).toEqual([])
  })

  test('a blur after a sync schema is checked', async () => {
    const { form, name, messages, setTaken } = setup({ isAsync: false })
    setTaken('free')

    const submit = form.submit().catch(noop)
    name.reset()
    name.focus.out()
    await wrap(submit)

    expect(messages()).toEqual(['taken'])
  })
})
