---
title: Field array
---

In Reatom, a dynamic field list shares most traits with `reatomField` and is based on the `reatomLinkedList` primitive, which provides extremely high rendering performance and editing operations for dynamic field lists.

However, since fields and forms in Reatom are initialized outside the UI layer, and the initialized fields can receive various settings for establishing external reactive connections/persistence/etc, dynamic field initialization differs significantly from other libraries, and here we will examine this in detail.

## Initialization

There are several ways to initialize array fields:

### Array Literals

The simplest way is to specify array literals, which must have type information for correct type inference:

```ts
const emailsFieldArray = reatomFieldArray(['mail@example.com'], 'emails')
```

In this case, `reatomFieldArray` will know that you passed an array with a default `string` value, and this will be enough to build a dynamic field list with a single default item:

```ts
emailsFieldArray().head // first email field, or null when empty
```

But a default value is not always available. In that case, you can explicitly specify generics in `reatomFieldArray` or use typed arrays—it all depends on the use case:

```ts
const emailsFieldArray = reatomFieldArray<string>([], 'emails')
// OR
const emailsFieldArray = reatomFieldArray(new Array<string>(), 'emails')
```

#### Behavior when specifying object literals

Everything works quite obviously when specifying an array of primitive values. But what if we specify an array of objects containing primitives, or even other nested objects?

```ts
const contactsFieldArray = reatomFieldArray(
  [{ name: 'John Doe', phone: '+14151234567' }],
  'contacts',
)

contactsFieldArray().head?.phone() // '+14151234567'
```

The object fields simply... [got atomized](/handbook/atomization/)! This means that object keys at any nesting level will be automatically wrapped in `reatomField`.

Let's say that's the case, but what if you need to configure a field during its creation: specify an individual validation function, configure value transformation, add persistence? The following initialization method is suitable for this.

### Item Factory

When it comes to configuring a dynamically created field, the item factory, or the `create` parameter of `reatomFieldArray`, comes to the rescue:

```ts
const contactsFieldArray = reatomFieldArray(
  (params: { name: string; phone: string; hidden: boolean }, elementName) => ({
    name: params.name,
    phone: reatomField(params.phone, {
      name: `${elementName}.phone`,
      validate: z.e164(), // zod built-in E.164 phone number validator
      validateOnBlur: true,
    }),
    hidden: reatomBoolean(params.hidden, `${elementName}.hidden`).extend(
      withField(),
    ),
  }),
  'contacts',
)

const newItem = contactsFieldArray.create({
  name: 'John Doe',
  phone: '+14151234567',
  hidden: false,
})

newItem.name() // -> FieldAtom<string>
newItem.phone() // -> FieldAtom<string>
newItem.hidden() // -> BooleanAtom & FieldExt<boolean>
```

Here we specified a function that describes how each element of the dynamic list will be created. Notable points here:

- We explicitly specified the `params` type to nominally indicate what the "parameters" for creating an element would look like during the element creation operation, or when initializing the original list elements. By the way, this could again be avoided in favor of type inference if at least one default list element was specified:

```diff lang="ts"
const contactsFieldArray = reatomFieldArray(
+  [{ name: '', phone: '', hidden: false }],
  {
    name: 'contacts',
+    create: (params, name) => ({
      name: params.name,
      phone: reatomField(params.phone, {
        name: `${name}.phone`,
        validate: z.e164(), // zod built-in E.164 phone number validator
        validateOnBlur: true
      }),
      hidden: reatomBoolean(params.hidden, `${name}.hidden`).extend(withField())
    }),
  }
)
```

- We left the `name` field with a primitive value from the `params.name` parameter. And this still means that for this part of the element **atomization will occur and a `reatomField` will be created in its place**. This is useful to avoid writing extra code for field initialization if no specific configuration is required.
- Technically, `FieldAtom` as a result of calling `reatomField` is also an object, but atomizing each property of this object would be a bug and unexpected behavior. Therefore, like primitive values, **`reatomField` is the atomization termination point**, and based on this, you can create fields with object values without automatic atomization of their keys.

```ts
const groupsFieldArray = reatomFieldArray(
  [{ name: '', permissions: ['read'] }],
  {
    name: 'groups',
    create: (params, name) => ({
      name: params.name,
      permissions: reatomField(params.permissions, `${name}.permissions`),
    }),
  },
)

const group = groupsFieldArray.create({
  name: 'admin',
  permissions: ['read', 'write', 'delete'],
})

group.name() // -> FieldAtom<string>
group.permissions() // -> FieldAtom<string[]>
```

## Validation behavior

Although `reatomFieldArray` is a list of dynamic fields, this model is not aggregational like [`reatomFieldSet`](/handbook/forms/concepts/fieldset/#aggregate-atoms). This model contains its own separate `validation`, `focus` atoms and its own `initState` separately from the underlying fields or other dynamic field lists.

Therefore, there are some nuances in ensuring `reatomFieldArray` validation when working with validation schemas. Since `reatomFieldArray` is based on `reatomLinkedList`, the SoT state of field array is not an array but a `LinkedList` instance—a special structure that will always contain non-deatomized data, making schema validation not straightforward.

```ts
const emailsFieldArray = reatomFieldArray(['test@mail.com'], {
  name: 'emails',
  validate: z.array(z.any()).min(2, 'min'),
  validateOnChange: true,
})
```

Schema validation works well here for validating the number of elements in the list, provided that we specify a `z.any()` contract for each element. It is also possible to describe a contract for a primitive field list using `z.transform`, but this won't make sense because the schema won't be able to react to state changes inside the dynamic list.

If the field list invariant depends on states inside the list, [reactive validation callback](/handbook/forms/concepts/reactive-validation/) will work:

```ts
const contactsFieldArray = reatomFieldArray(
  [{ name: '', address: '', enabled: true }],
  {
    name: 'contacts',
    validateOnChange: true,
    validateOnConnect: true,
    validate: ({ state }) => {
      return state.every((group) => !group.enabled())
        ? 'At least one contact should be enabled'
        : undefined
    },
  },
)
```

How this will work:

- `validateOnConnect` activates the first validation when the component that renders the field list is mounted
- The validation callback will be called to process validation, where a subscription to the `enabled` field will occur in a loop along with the first validation of the initial values
- Subsequent validations will occur when new elements are added and when the `enabled` field of each element changes

## Available Methods

Field arrays expose the structural actions of `reatomLinkedList`. Keep the field returned by `create` so you can move or remove it directly.

```ts
import { getListNext, reatomFieldArray } from '@reatom/core'

const emails = reatomFieldArray<string>([], 'emails')
const home = emails.create('home@example.com')
const work = emails.create('work@example.com')

emails.move(work, null) // move to the head
getListNext(emails, work) === home // true
emails.swap(home, work)
emails.remove(work)
emails.clear()
```

Use `find(predicate)` to look up a field or `getListPrev(emails, field)` to get its predecessor. In Reatom JSX, `reatomListMap` keeps each field's input mounted across moves.

```tsx
import { reatomFieldArray, reatomListMap } from '@reatom/core'

const emails = reatomFieldArray(['home@example.com'], 'emails')
const EmailInputs = () => (
  <div>
    {reatomListMap(emails, (email) => (
      <input model:value={email} />
    ))}
  </div>
)
```

Use `emails.array()` for consumers that expect arrays, such as a React component that renders fields with `.map()`.

Since we use the "field as model" approach and each field is an object, we can achieve maximum type safety by working directly with objects. But the cherry on top is atomization, a principle used by array fields that allows maintaining a high-quality type-safe experience at any level of nesting in your forms.

## Nested Array Fields

You can also create nested array structures:

```ts
const addressesFieldArray = reatomFieldArray([
  {
    street: '',
    city: '',
    tags: ['home'],
  },
])

// Access nested fields
const firstAddress = addressesFieldArray().head
const firstTag = firstAddress?.tags().head
```

And you can use `FieldArrayItem` type helper to infer type of the field array item:

```tsx
import type { FieldArrayItem } from '@reatom/core'
import { reatomComponent } from '@reatom/react'

type AddressFieldType = FieldArrayItem<typeof form.fields.addresses>

const AddressField = reatomComponent(
  ({ element }: { element: AddressFieldType }) => {
    // ...
  },
)

type AddressTagFieldType = FieldArrayItem<AddressFieldType['tags']>

const AddressTagField = reatomComponent(
  ({ element }: { element: AddressTagFieldType }) => {
    // ...
  },
)
```

## Known limitations

Field arrays compare the current fields with their initial state using a shallow comparison. The initial and current lists can share live links, so a move or swap alone may leave `dirty` unchanged. If order matters to your form, keep a separate snapshot of the initial field IDs and compare their order when validating.
