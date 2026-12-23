import type {
  AbortExt,
  Action,
  Computed,
  Deatomize,
  FieldError,
  FieldFocus,
  FieldValidation,
  Rec,
  RecordAtom,
  ValidationAtom,
} from '../'
import {
  action,
  computed,
  deatomize,
  getListNext,
  isAtom,
  isRec,
  named,
  ReatomError,
  withAbort,
  withMemo,
} from '../'
import { type FieldAtom } from './reatomField'
import { type FieldArrayAtom, isFieldArrayAtom } from './reatomFieldArray'
import {
  type FieldsAtomize,
  type FieldsAtomizeInitState,
  type FieldsAtomizeInitStateRecord,
  type FieldsAtomizeModel,
  reatomFieldsAtomize,
} from './reatomFieldsAtomize'
import { fieldInitFocus, isFieldAtom } from './withBaseField'

/** Field validation error with a reference to the field where it occurred. */
export interface FieldSetFieldError extends FieldError {
  field: FieldAtom | FieldArrayAtom
}

/**
 * Aggregated validation state of a fieldset, computed from all nested fields.
 * Disabled fields are excluded from validation computations.
 */
export interface FieldSetValidation {
  /** The list of field validation errors. */
  errors: FieldSetFieldError[]

  /** True if ALL fields in the fieldset have been triggered. */
  triggered: boolean

  /**
   * Promise resolving to all async validation errors, or undefined if no async
   * validations are running.
   */
  validating: undefined | Promise<{ errors: FieldSetFieldError[] }>
}

export type DeepPartial<T, Skip = never> = {
  [K in keyof T]?: T[K] extends Skip
    ? T[K]
    : T[K] extends Rec
      ? DeepPartial<T[K], Skip>
      : T[K]
}

/** Initial state structure for creating a fieldset. */
export type FieldSetInitState = FieldsAtomizeInitStateRecord

/**
 * Deatomized (plain object) state of the fieldset, derived from all field
 * values.
 */
export type FieldSetState<InitState extends FieldSetInitState> = Deatomize<
  FieldsAtomize<InitState>
>

/**
 * Partial state for init/reset operations, allowing partial updates to field
 * values.
 */
export type FieldSetPartialState<InitState extends FieldSetInitState> =
  DeepPartial<FieldSetState<InitState>, Array<unknown>>

/**
 * Fieldset atom without validation capabilities. Groups related fields and
 * manages them as a single unit with aggregated focus state.
 */
export interface ValidationlessFieldSetAtom<InitState extends FieldSetInitState>
  extends Computed<FieldSetState<InitState>>, FieldsAtomizeModel<InitState> {
  /** Computed list of all the fields from the fields tree */
  fieldsList: Computed<FieldAtom[]>

  /** Computed list of all the field arrays from the fields tree */
  fieldArraysList: Computed<FieldArrayAtom[]>

  /**
   * Computed list of all the fields and field arrays from the fields tree, in
   * the order of the tree. A field array goes before the fields of its items.
   */
  allFieldsList: Computed<Array<FieldAtom | FieldArrayAtom>>

  /**
   * Atom with the state of the fieldset, computed from all the fields in
   * `fieldsList`
   *
   * @deprecated Use target atom instead
   */
  fieldsState: Computed<FieldSetState<InitState>>

  /**
   * Atom with focus state of the fieldset, computed from all the fields in
   * `allFieldsList`
   */
  focus: Computed<FieldFocus>

  /** Action to set initial values for each field or field array in the fieldset */
  init: Action<[initState: FieldSetPartialState<InitState>], void>

  /** Action to reset the state, the value, the validation, and the focus states. */
  reset: Action<[initState?: FieldSetPartialState<InitState>], void>
}

/**
 * Fieldset atom with full validation support. Aggregates validation state from
 * all nested fields, can be used as a lens over form fields.
 */
export interface FieldSetAtom<
  InitState extends FieldSetInitState,
> extends ValidationlessFieldSetAtom<InitState> {
  /**
   * Atom with validation state of the fieldset, computed from all the fields in
   * `allFieldsList`
   */
  validation: Computed<FieldSetValidation> & {
    /** Action to trigger fieldset validation. */
    trigger: Action<[], FieldSetValidation> & AbortExt
  }
}

/**
 * Creates a fieldset that groups related fields and manages them as a single
 * unit.
 *
 * **Use cases:**
 *
 * - **Reusable field groups** — create compound fields like `addressFieldSet` to
 *   reuse across forms
 * - **Lenses over form** — split a large form into logical sections (e.g., wizard
 *   steps) with independent validation/focus tracking
 * - **Aggregated state** — track combined `focus`, `validation`, and values of
 *   multiple fields
 *
 * Provides `fieldsList`/`fieldArraysList`/`allFieldsList` for iteration,
 * `init`/`reset` for bulk operations. The fieldset itself is a computed atom of
 * all field values.
 *
 * @example
 *   // Reusable field group
 *   const reatomAddressFieldSet = (name: string) =>
 *     reatomFieldSet(
 *       {
 *         street: '',
 *         city: '',
 *         zip: '',
 *       },
 *       name,
 *     )
 *
 *   const shippingFieldSet = reatomAddressFieldSet('order.shipping')
 *   const billingFieldSet = reatomAddressFieldSet('order.billing')
 *
 *   const form = reatomForm(
 *     { shipping: shippingFieldSet.fields, billing: billingFieldSet.fields },
 *     'order',
 *   )
 *
 * @example
 *   // Lens over form for wizard steps
 *   const form = reatomForm(
 *     {
 *       name: '',
 *       email: '',
 *       address: '',
 *       phone: '',
 *     },
 *     'registration',
 *   ).extend((form) => ({
 *     step1: reatomFieldSet(
 *       { name: form.fields.name, email: form.fields.email },
 *       `${form.name}.step1`,
 *     ),
 *     step2: reatomFieldSet(
 *       { address: form.fields.address, phone: form.fields.phone },
 *       `${form.name}.step2`,
 *     ),
 *   }))
 *
 *   // Each step has independent validation.triggered and focus states
 *
 * @param initState - Initial state structure or factory function `(name) =>
 *   state` for scoped naming
 * @param name - Debug name for the fieldset
 * @see {@link https://reatom.dev/handbook/forms/concepts/form/|Form documentation}
 * @see {@link https://reatom.dev/handbook/forms/concepts/fieldset/|Fieldset documentation}
 */
export const reatomFieldSet = <InitState extends FieldSetInitState>(
  initState: InitState | ((name: string) => InitState),
  name: string = named('fieldSet'),
): FieldSetAtom<InitState> => {
  const { fields, experimental_onFieldCreated } = reatomFieldsAtomize(
    typeof initState == 'function' ? initState(name) : initState,
    `${name}.fields`,
  )

  const allFieldsList = computed(
    () => computeAllFieldsList(fields),
    `${name}._allFieldsList`,
  )
  const fieldsList = computed(
    () =>
      allFieldsList().filter(
        (field): field is FieldAtom => !isFieldArrayAtom(field),
      ),
    `${name}._fieldsList`,
  )
  const fieldArraysList = computed(
    () => allFieldsList().filter(isFieldArrayAtom),
    `${name}._fieldArraysList`,
  )
  const fieldsState = computed(() => deatomize(fields), name)

  const focus = computed(() => {
    const focus = { ...fieldInitFocus }

    for (const field of allFieldsList()) {
      if (field.disabled()) continue

      const { active, dirty, touched } = field.focus()
      focus.active ||= active
      focus.dirty ||= dirty
      focus.touched ||= touched
    }

    return focus
  }, `${name}.focus`).extend(withMemo())

  const validation = computed(() => {
    const validationErrors: FieldSetFieldError[] = []
    const promises: Promise<{ errors: FieldSetFieldError[] }>[] = []
    const validation: FieldSetValidation = {
      errors: validationErrors,
      validating: undefined,
      triggered: true,
    }

    for (const field of allFieldsList()) {
      if (field.disabled()) continue

      const errors = field.validation.errors()
      const { triggered, validating } = field.validation()

      validation.triggered &&= triggered
      validationErrors.push(...errors.map((err) => ({ ...err, field })))

      if (validating)
        promises.push(
          validating.then(({ errors }) => ({
            errors: errors.map((err) => ({ ...err, field })),
          })),
        )
    }

    validation.validating = promises.length
      ? Promise.all(promises).then((results) => ({
          errors: results.flatMap((e) => e.errors),
        }))
      : undefined

    return validation
  }, `${name}.validation`).extend(withMemo(), (target) => ({
    trigger: action(() => {
      for (const field of allFieldsList()) {
        if (isFieldArrayAtom(field)) revalidateFieldArray(field)
        else if (!field.validation().triggered || field.validation.isOutdated())
          field.validation.trigger()
      }

      return target()
    }, `${target.name}.trigger`).extend(withAbort()),
  }))

  const reinitState = (
    initState: FieldSetPartialState<InitState>,
    fields: FieldsAtomize<InitState>,
  ) => {
    for (const [key, value] of Object.entries(initState)) {
      // @ts-expect-error bad value inference
      const targetValue = fields[key]
      if (!targetValue)
        throw new ReatomError(`Field ${key} not found in fields`)

      if (isRec(value) && !isAtom(targetValue)) {
        // @ts-expect-error bad value inference from Object.entries
        reinitState(value, targetValue)
      } else if (isFieldAtom(targetValue)) {
        ;(targetValue as FieldAtom).initState.set(value)
      }
    }
  }

  const init = action((initState: FieldSetPartialState<InitState>) => {
    reinitState(initState, fields)
  }, `${name}.init`)

  const reset = action((initState?: FieldSetPartialState<InitState>) => {
    if (initState) init(initState)

    // Arrays go first: their reset changes which fields are in `fieldsList`. The
    // list is read again on each step, because the reset of an array can bring
    // back its nested arrays, which always come after it.
    for (let i = 0; i < fieldArraysList().length; i++)
      fieldArraysList()[i]!.reset()
    fieldsList().forEach((fieldAtom) => fieldAtom.reset())
  }, `${name}.reset`)

  return Object.assign(fieldsState, {
    fields,
    fieldsState,
    fieldsList,
    fieldArraysList,
    allFieldsList,
    focus,
    validation,
    init,
    reset,
    experimental_onFieldCreated,
  })
}

/**
 * Validates a field array even if it is already `triggered`. The items of an
 * array can change without a change of the array itself, so `triggered` does
 * not prove that its last errors are still actual. Errors from other sources,
 * like a form schema or a server response, are dropped for the same reason.
 */
const revalidateFieldArray = ({ disabled, validation }: FieldArrayAtom) => {
  if (disabled()) return

  if (validation.errors().some(({ source }) => source !== 'validation'))
    validation.errors.set((errors) =>
      errors.filter(({ source }) => source === 'validation'),
    )

  if (validation().triggered) _repeatArrayCheck(validation)
  else validation.trigger()
}

/** @internal Runs the check of an array that is not changed itself. */
export const _repeatArrayCheck = /* @__PURE__ */ action(
  (validation: ValidationAtom) => {
    const target = validation as unknown as RecordAtom<FieldValidation>
    target.merge({ triggered: false })
    validation.trigger()
  },
  'form.repeatArrayCheck',
)

const computeAllFieldsList = <InitState extends FieldsAtomizeInitState>(
  fields: FieldsAtomize<InitState> | FieldsAtomize<FieldsAtomizeInitState>,
): Array<FieldAtom | FieldArrayAtom> => {
  const fieldsList: Array<FieldAtom | FieldArrayAtom> = []

  if (isFieldArrayAtom(fields)) {
    fieldsList.push(fields)
    const list = fields()
    for (let node = list.head; node; node = getListNext(list, node))
      fieldsList.push(...computeAllFieldsList(node))
  } else if (isRec(fields)) {
    for (const element of Object.values(fields)) {
      fieldsList.push(...computeAllFieldsList(element as typeof fields))
    }
  } else {
    fieldsList.push(fields as FieldAtom)
  }
  return fieldsList
}

/** @deprecated Renamed. Use FieldSetInitState instead */
export type FormInitState = FieldSetInitState

/** @deprecated Renamed. Use FieldSetState instead */
export type FormState<InitState extends FieldSetInitState> =
  FieldSetState<InitState>

/** @deprecated Renamed. Use FieldSetPartialState instead */
export type FormPartialState<InitState extends FieldSetInitState> =
  FieldSetPartialState<InitState>

/** @deprecated Renamed. Use ValidationlessFieldSetAtom instead */
export type ValidationlessFieldSet<InitState extends FieldSetInitState> =
  ValidationlessFieldSetAtom<InitState>

/** @deprecated Renamed. Use FieldSetAtom instead */
export type FieldSet<InitState extends FieldSetInitState> =
  FieldSetAtom<InitState>
