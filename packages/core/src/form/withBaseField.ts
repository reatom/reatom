import type { StandardSchemaV1 } from '@standard-schema/spec'

import {
  _read,
  type AbortExt,
  abortVar,
  type Action,
  action,
  type ArrayAtom,
  type AssignerExt,
  type Atom,
  atom,
  AtomInitState,
  type AtomLike,
  type AtomState,
  type BooleanAtom,
  computed,
  effect,
  type Frame,
  isAbort,
  isAtom,
  isCausedBy,
  isDeepEqual,
  isStandardSchema,
  peek,
  reatomArray,
  reatomBoolean,
  reatomRecord,
  type Rec,
  type RecordAtom,
  top,
  withAbort,
  withActions,
  withCallHook,
  withChangeHook,
  withComputed,
  withConnectHook,
  withInit,
  withMiddleware,
  wrap,
} from '../'
import { toError } from './utils'

/**
 * Represents the focus-related state of a form field. Tracks whether the field
 * is currently active, has been modified, or has been interacted with.
 */
export interface FieldFocus {
  /** The field is focused. */
  active: boolean

  /** The field state is not equal to the initial state. */
  dirty: boolean

  /** The field has ever gained and lost focus. */
  touched: boolean
}

/**
 * Base structure for field validation errors. Contains the error message and
 * optional metadata with additional error details.
 *
 * @template Meta - Type of the metadata object for additional error context
 * @see {@link FieldError}
 */
export interface FieldErrorBody<Meta = any> {
  /** The message of the error useful for a user. */
  message: string
  /**
   * The record with arbitrary information about the error like minimum chars,
   * upper bound of a number, etc.
   */
  meta?: Rec<Meta>
}

/**
 * The source type of a field error. Built-in value is `'validation'` for errors
 * from the validate function, but custom string sources are also allowed for
 * external error sources (e.g., server errors).
 */
export type FieldErrorSource = 'validation' | (string & {})

/**
 * Complete field error structure that includes the error body and its source.
 * Extends {@link FieldErrorBody} with information about where the error
 * originated.
 *
 * @template Meta - Type of the error metadata object
 * @see {@link FieldErrorBody}
 * @see {@link FieldErrorSource}
 */
export interface FieldError<Meta = any> extends FieldErrorBody<Meta> {
  /**
   * The type of an error source. The value will be `validation` if the error
   * occurred due to the `validate` function.
   */
  source: FieldErrorSource
}

/**
 * Validation function type for field validation. Receives field metadata and
 * returns validation result synchronously or asynchronously.
 *
 * @template State - The field state type
 * @template Value - The value type passed to validation (can differ from State
 *   via `getValue`)
 * @param meta - Object containing current field state, value, focus status, and
 *   validation state
 * @returns Validation result or a promise resolving to it
 * @see {@link FieldValidateOptionResult}
 * @see {@link FieldFocus}
 * @see {@link FieldValidation}
 */
export type FieldValidateOption<State = any, Value = State> = (meta: {
  state: State
  value: Value
  focus: FieldFocus
  validation: FieldValidation
}) =>
  FieldValidateOptionResult<State> | Promise<FieldValidateOptionResult<State>>

/**
 * Possible return types from a validation function. Supports simple error
 * strings, arrays of errors, {@link FieldErrorBody} objects, or a
 * {@link https://github.com/standard-schema/standard-schema | Standard Schema}
 * for declarative validation.
 *
 * @template State - The field state type for Standard Schema validation
 * @see {@link FieldErrorBody}
 * @see {@link FieldValidateOption}
 */
export type FieldValidateOptionResult<State = any> =
  | string
  | string[]
  | FieldErrorBody
  | FieldErrorBody[]
  | StandardSchemaV1<State>
  | void
  | undefined

/**
 * Represents the current validation state of a field. Contains the computed
 * error message, trigger status, and async validation promise.
 *
 * @see {@link FieldError}
 * @see {@link ValidationAtom}
 */
export interface FieldValidation {
  /** Message of the first validation error, computed from errors atom */
  error: undefined | string

  /** The validation actuality status. */
  triggered: boolean

  /** The field async validation status. */
  validating: undefined | Promise<{ errors: FieldError[] }>
}

/**
 * Atom interface for managing field focus state. Provides actions for
 * programmatically focusing and blurring the field.
 *
 * @see {@link FieldFocus}
 * @see {@link BaseFieldExt.focus}
 */
export interface FocusAtom extends AtomLike<FieldFocus> {
  /** Action for handling field focus. */
  in: Action<[], FieldFocus>

  /** Action for handling field blur. */
  out: Action<[], FieldFocus>
}

/**
 * Atom interface for managing field validation state. Provides actions to
 * trigger validation, access errors, and clear errors by source.
 *
 * @see {@link FieldValidation}
 * @see {@link FieldError}
 * @see {@link BaseFieldExt.validation}
 */
export interface ValidationAtom extends AtomLike<FieldValidation> {
  /** Action to trigger field validation. */
  trigger: Action<[], FieldValidation> & AbortExt

  /** Full list of all errors related to the field */
  errors: ArrayAtom<FieldError>

  /**
   * Checks if an atom that `validate` has read changed after the last check.
   *
   * @internal
   */
  isOutdated: () => boolean

  /** Action to clear all errors by passed sources. */
  clearErrors: Action<[...sources: FieldErrorSource[]], FieldValidation>
}

/**
 * Reference interface for the DOM element associated with a field. Used for
 * programmatic focus management.
 */
export interface FieldElementRef {
  focus: (options?: { preventScroll?: boolean }) => void
}

/**
 * Marker interface for atoms extended with field behavior. Used for type
 * narrowing via {@link isFieldAtom}.
 *
 * @template State - The field state type
 * @see {@link isFieldAtom}
 */
export interface FieldLikeAtom<State = any> extends Atom<State> {
  __reatomField: true
}

/**
 * Configuration options for the {@link withBaseField} extension. Defines
 * validation behavior, focus handling, and state normalization.
 *
 * @template State - The field state type
 * @template Value - The value type for validation (defaults to State)
 * @template InitStateParams - Parameters for reset action (defaults to
 *   `[initState: State]`)
 * @template NormalizedState - Normalized state type for comparison (defaults to
 *   State)
 * @see {@link withBaseField}
 * @see {@link BaseFieldExt}
 */
export interface BaseFieldExtOptions<
  State = any,
  Value = State,
  InitStateParams extends unknown[] = [initState: State],
  NormalizedState = State,
> {
  /**
   * Optional callback to get value for validation. By default returns the field
   * state.
   */
  getValue?: (state: State) => Value

  /**
   * Optional callback to normalize the state before pass it to callbacks such
   * as `validate` or `isDirty`. By default returns the field state.
   */
  getNormalizedState?: (state: State) => NormalizedState

  /**
   * The callback used to determine whether the state has changed (dirty check).
   * By default, it utilizes `isDeepEqual` from reatom/utils comparing states.
   */
  isDirty?: (newState: NormalizedState, prevState: NormalizedState) => boolean

  /** The callback to validate the field. */
  validate?:
    | FieldValidateOption<NoInfer<NormalizedState>, Value>
    | StandardSchemaV1<NoInfer<NormalizedState>>

  /**
   * Defines if the field is disabled by default.
   *
   * @default false
   */
  disabled?: boolean

  /** Defines a default element reference associated with the field. */
  elementRef?: FieldElementRef

  /**
   * Defines the reset behavior of the validation state during async validation.
   *
   * @default false
   */
  keepErrorDuringValidating?: boolean

  /**
   * Defines the reset behavior of the validation state on field change. Useful
   * if the validation is triggered on blur or submit only.
   *
   * @default !validateOnChange
   */
  keepErrorOnChange?: boolean

  /**
   * Defines if the validation should be triggered with every field change.
   *
   * @default false
   */
  validateOnChange?: boolean

  /**
   * Defines if the validation should be triggered on the field blur.
   *
   * @default false
   */
  validateOnBlur?: boolean

  /**
   * Defines if the validation should be triggered when the field is connected
   * (binded to UI/being a part of reactive subscription).
   *
   * @default false
   */
  validateOnConnect?: boolean

  /**
   * Optional custom initState atom. If provided, its setter params will be used
   * for the reset action.
   */
  initStateAtom: Atom<State, InitStateParams>
}

/**
 * Extension interface added to atoms by {@link withBaseField}. Provides focus
 * management, validation, reset functionality, and runtime options.
 *
 * @template State - The field state type
 * @template InitStateParams - Parameters for the reset action
 * @see {@link withBaseField}
 * @see {@link BaseFieldExtOptions}
 */
export interface BaseFieldExt<
  State = any,
  InitStateParams extends unknown[] = [initState: State],
> {
  /** Atom of an object with all related focus statuses. */
  focus: FocusAtom

  /** The initial state of the atom. */
  initState: Atom<State, InitStateParams>

  /** Action to reset the state, the validation, and the focus. */
  reset: Action<[] | InitStateParams, void>

  /** Atom of an object with all related validation statuses. */
  validation: ValidationAtom

  /** Atom that defines if the field is disabled */
  disabled: BooleanAtom

  /** Atom with the reference to the field element. */
  elementRef: Atom<FieldElementRef | undefined>

  options: RecordAtom<{
    /**
     * Defines the reset behavior of the validation state during async
     * validation.
     *
     * @default false
     */
    keepErrorDuringValidating: boolean | undefined

    /**
     * Defines the reset behavior of the validation state on field change.
     * Useful if the validation is triggered on blur or submit only.
     *
     * @default !validateOnChange
     */
    keepErrorOnChange: boolean | undefined

    /**
     * Defines if the validation should be triggered with every field change.
     *
     * @default false
     */
    validateOnChange: boolean | undefined

    /**
     * Defines if the validation should be triggered on the field blur.
     *
     * @default false
     */
    validateOnBlur: boolean | undefined

    /**
     * Defines if the validation should be triggered when the field is connected
     * (binded to UI/being a part of reactive subscription).
     *
     * @default false
     */
    validateOnConnect: boolean | undefined

    shouldValidate: boolean | undefined
  }>

  __reatomField: true
}

export const fieldInitFocus: FieldFocus = {
  active: false,
  dirty: false,
  touched: false,
}

export const fieldInitValidation: FieldValidation = {
  error: undefined,
  triggered: false,
  validating: undefined,
}

export const fieldInitValidationLess: FieldValidation = {
  error: undefined,
  triggered: true,
  validating: undefined,
}

/** Checks if an atom that a validator has read has another result now. */
const isFrameOutdated = (frame: Frame): boolean => {
  const isChanged = ({ atom, state, error }: Frame) => {
    const last = _read(atom)!
    return !Object.is(last.state, state) || !Object.is(last.error, error)
  }
  const frames = new Set([frame])
  for (const each of frames) {
    if (each.atom.__reatom.reactive)
      for (const pub of each.pubs.slice(1)) frames.add(pub!)
    else frames.delete(each)
  }
  // To run an async computed could start a request that the next check does not
  // need. So the results that it was made of are compared, not the new result.
  const isAsync = [...frames].some(({ state }) => state instanceof Promise)
  if (isAsync) return [...frames].some(isChanged)

  try {
    peek(frame.atom)
  } catch {
    // the error is in the frame
  }
  return frames.has(frame) && isChanged(frame)
}

/** Reads atoms again without new dependencies, each one time. */
const createRefresh = () => {
  const frames = new Map<AtomLike, Frame>()
  return (pub: Frame): Frame => {
    if (!pub.atom.__reatom.reactive) return pub
    let frame = frames.get(pub.atom)
    if (!frame) {
      try {
        peek(pub.atom)
      } catch {
        // the error is in the frame
      }
      frames.set(pub.atom, (frame = _read(pub.atom)!))
    }
    return frame
  }
}

type CheckedAtom = AtomLike & Pick<ValidationAtom, 'errors'>

/** The effects that run a check again, with the validation that they write. */
const checks = new WeakMap<AtomLike, CheckedAtom>()

/** The checks whose last run was async. */
const asyncChecks = new WeakSet<AtomLike>()

/** The last check of each validation, in each context. */
const lastChecks = new WeakMap<Frame['root'], WeakMap<AtomLike, AtomLike>>()

const addCheck = (check: Frame, validation: CheckedAtom) => {
  checks.set(check.atom, validation)
  let last = lastChecks.get(check.root)
  if (!last) lastChecks.set(check.root, (last = new WeakMap()))
  last.set(validation, check.atom)
  last.set(validation.errors, check.atom)
  return check.atom
}

/** All atoms that are connected with the given ones in one direction. */
const collectAtoms = (
  atoms: AtomLike[],
  next: (frame: Frame) => Array<unknown>,
): Set<AtomLike> => {
  const result = new Set(atoms)
  for (const each of result) {
    const frame = _read(each)
    if (frame)
      for (const atom of next(frame)) if (isAtom(atom)) result.add(atom)
  }
  return result
}

/**
 * Writes the result of a check. The validator can read this result, for example
 * in the validation of the form. That must not start the check again, but each
 * other change of what it reads must. Async checks that read the results of
 * each other do not start each other again, it would never end. A sync check
 * always follows, it ends when its errors stay the same.
 */
const writeResult = <T>(
  check: undefined | AtomLike,
  isAsync: boolean,
  write: () => T,
): T => {
  if (!check) return write()

  const readers = new Set([check])
  if (isAsync) {
    const own = checks.get(check)!
    const last = lastChecks.get(_read(check)!.root)
    // Everything that this check reads, also through other async checks.
    const sources = collectAtoms([check], ({ pubs, atom }) => {
      const next: unknown[] = pubs.slice(1).map((pub) => pub!.atom)
      const other = last?.get(atom)
      if (other && asyncChecks.has(other)) next.push(other)
      return next
    })
    for (const reader of collectAtoms([own, own.errors], ({ subs }) => subs)) {
      const read = checks.get(reader)
      if (
        read &&
        asyncChecks.has(reader) &&
        (sources.has(read) || sources.has(read.errors))
      )
        readers.add(reader)
    }
  }
  let refresh = createRefresh()
  const restores = [...readers].map((reader) => ({
    reader,
    // Changes that came from somewhere else before this write stay.
    isActual: _read(reader)!.pubs.map((pub, i) => {
      if (i === 0) return false
      const { state, error } = refresh(pub!)
      return Object.is(state, pub!.state) && Object.is(error, pub!.error)
    }),
  }))

  // A write during the check would make the kernel run it once more.
  const { processing } = check.__reatom
  const result = write()
  check.__reatom.processing = processing

  refresh = createRefresh()
  for (const { reader, isActual } of restores) {
    const frame = _read(reader)!
    frame.pubs = frame.pubs.map((pub, i) =>
      isActual[i] ? refresh(pub!) : pub,
    ) as Frame['pubs']
  }
  return result
}

const runValidation = <State, Value = State>({
  validationState: validation,
  state,
  value,
  focus,
  keepErrorDuringValidating,
  validateFn,
  validationAtom,
  caller,
  check,
}: {
  /** The effect that runs the validator again. */
  check?: AtomLike
  caller: Frame
  validationAtom: RecordAtom<FieldValidation> & Pick<ValidationAtom, 'errors'>
  validationState: FieldValidation
  state: State
  value: Value
  focus: FieldFocus
  keepErrorDuringValidating: boolean
  validateFn: BaseFieldExtOptions<State, Value>['validate']
}) => {
  let promise: undefined | FieldError[] | Promise<FieldError[]>

  const commit = (
    errors: undefined | FieldError[],
    validating?: FieldValidation['validating'],
  ) =>
    writeResult(check, promise instanceof Promise, () => {
      // Equal errors are no change, so two checks that read each other can end.
      const prevErrors = peek(validationAtom.errors)
      if (errors && !isDeepEqual(errors, prevErrors))
        validationAtom.errors.set(errors)
      return validationAtom.merge({
        error: (errors ?? prevErrors)[0]?.message,
        triggered: true,
        validating,
      })
    })

  const transformStandardSchemaResult = (
    result: StandardSchemaV1.Result<State> | undefined,
  ) => {
    if (!result?.issues?.length) return []

    return result.issues.map((issue) => ({
      source: 'validation',
      message: issue.message,
      meta: undefined,
    }))
  }

  try {
    // Standard Schemas can be callable, so `~standard` decides first.
    if (isStandardSchema(validateFn)) {
      const task = validateFn['~standard'].validate(state)

      promise =
        task instanceof Promise
          ? task.then(wrap(transformStandardSchemaResult))
          : transformStandardSchemaResult(task)
    } else if (validateFn) {
      const transformResult = (result: FieldValidateOptionResult<State>) => {
        if (!result) return []

        if (isStandardSchema(result)) {
          let validatonResult = result['~standard'].validate(state)
          return validatonResult instanceof Promise
            ? validatonResult.then(wrap(transformStandardSchemaResult))
            : transformStandardSchemaResult(validatonResult)
        }

        const toFieldError = (error: string | FieldErrorBody): FieldError => {
          return typeof error == 'string'
            ? { source: 'validation', message: error }
            : Object.assign({ source: 'validation' }, error)
        }

        return Array.isArray(result)
          ? result.map(toFieldError)
          : [toFieldError(result)]
      }

      const task = validateFn({
        state,
        value,
        focus,
        validation,
      })

      promise =
        task instanceof Promise
          ? task.then(wrap(transformResult))
          : transformResult(task)
    } else {
      // a form `schema` validates fields that have no `validate`
      promise = [] as FieldError[]
    }
  } catch (error) {
    // TODO: abort error might get here, should to handle it properly
    if (isAbort(error)) throw error

    promise = [{ source: 'validation', message: toError(error) }]
  }

  if (check) asyncChecks[promise instanceof Promise ? 'add' : 'delete'](check)

  if (promise instanceof Promise) {
    const validationPromise: FieldValidation['validating'] = (async () => {
      try {
        const errors = await wrap(promise)

        commit(errors)

        return { errors }
      } catch (error) {
        if (isAbort(error)) {
          // A newer check keeps its own state.
          if (validationAtom().validating === validationPromise)
            writeResult(check, true, () =>
              validationAtom.merge({
                // Without a result, if the submit that asked for it was aborted.
                triggered: !abortVar.find(
                  (controller) => controller?.signal.aborted || undefined,
                  caller,
                ),
                validating: undefined,
              }),
            )
          return { errors: validationAtom.errors() }
        }

        const validationErrors = [
          { source: 'validation', message: toError(error) },
        ]

        commit(validationErrors)

        return { errors: validationErrors }
      }
    })()

    return commit(keepErrorDuringValidating ? undefined : [], validationPromise)
  }

  return commit(promise)
}

/**
 * Atom extension that adds form field behavior to any atom. This is the
 * foundational extension used by higher-level primitives like `reatomField` and
 * `reatomFieldArray`.
 *
 * Adds focus tracking, validation with sync/async support, dirty checking,
 * reset functionality, and configurable validation triggers.
 *
 * @template Target - The target atom type to extend
 * @template Value - The value type for validation
 * @template InitStateParams - Parameters for the reset action
 * @template NormalizedState - Normalized state type for dirty comparison
 * @param options - Configuration options for field behavior
 * @returns An assigner extension that adds {@link BaseFieldExt} properties to
 *   the atom
 * @see {@link BaseFieldExtOptions}
 * @see {@link BaseFieldExt}
 */
export const withBaseField =
  <
    Target extends Atom,
    Value = AtomState<Target>,
    InitStateParams extends unknown[] = [initState: AtomState<Target>],
    NormalizedState = AtomState<Target>,
  >(
    options: BaseFieldExtOptions<
      AtomState<Target>,
      Value,
      InitStateParams,
      NormalizedState
    >,
  ): AssignerExt<BaseFieldExt<AtomState<Target>, InitStateParams>, Target> =>
  (target) => {
    const {
      isDirty = (newState: NormalizedState, prevState: NormalizedState) =>
        !isDeepEqual(newState, prevState),
      getValue = (state) => state,
      getNormalizedState = (state) => state,
      validate: validateFn,
      disabled: disabledInit = false,
      elementRef: elementRefInit,
      keepErrorDuringValidating: keepErrorDuringValidatingInit,
      keepErrorOnChange: keepErrorOnChangeInit,
      validateOnChange: validateOnChangeInit,
      validateOnBlur: validateOnBlurInit,
      validateOnConnect: validateOnConnectInit,
      initStateAtom,
    } = options

    const name = target.name

    // The updates of the field that were checked.
    const checked = new WeakSet<Frame>()

    const fieldOptions = reatomRecord(
      {
        validateOnChange: validateOnChangeInit,
        validateOnBlur: validateOnBlurInit,
        validateOnConnect: validateOnConnectInit,
        keepErrorDuringValidating: keepErrorDuringValidatingInit,
        keepErrorOnChange: keepErrorOnChangeInit,
        shouldValidate: undefined as boolean | undefined,
      },
      `${name}._fieldOptions`,
    ).extend((optionsTarget) => ({
      value: computed(() => {
        const {
          validateOnChange,
          validateOnBlur,
          validateOnConnect,
          keepErrorDuringValidating,
          keepErrorOnChange,
          shouldValidate,
        } = optionsTarget()

        return {
          validateOnChange: validateOnChange ?? false,
          validateOnBlur: validateOnBlur ?? false,
          validateOnConnect: validateOnConnect ?? false,
          keepErrorDuringValidating: keepErrorDuringValidating ?? false,
          keepErrorOnChange: keepErrorOnChange ?? !validateOnChange,
          shouldValidate: shouldValidate ?? !!validateFn,
        }
      }, `${optionsTarget.name}.value`),
    }))

    const disabled = reatomBoolean(disabledInit, `${name}._disabled`).extend(
      withChangeHook((status) => {
        if (!status) validation.trigger()
      }),
    )

    const elementRef = atom(elementRefInit, `${name}.elementRef`)

    initStateAtom.extend(
      withInit((state, ...params) => (params.length ? state : target())),
      withMiddleware(
        () =>
          function withBaseFieldInitState(next, ...params) {
            const frame = top()

            if (
              frame.pubs.length === 1 &&
              frame.pubs[0] === null &&
              frame.state instanceof AtomInitState
            ) {
              frame.state = null
            }

            return next(...params)
          },
        'read',
      ),
    )

    target.extend(
      withInit(() =>
        initStateAtom.__reatom.processing ? top().state : initStateAtom(),
      ),
      withChangeHook(() => {
        if (isCausedBy(reset, 1)) return

        focus.merge({ touched: true })

        // The hook is delayed: this tick could already check this update,
        // for example by a submit or by another change.
        const { triggered, validating } = validation()
        if (triggered && checked.has(_read(target)!)) return

        validation.trigger.abort('change')

        const { keepErrorOnChange, validateOnChange, shouldValidate } =
          fieldOptions.value()

        if (!keepErrorOnChange) validation.errors.set([])

        // The result is gone, also for a checked value that came back in this tick.
        if (validating || !keepErrorOnChange)
          validation.merge({
            triggered: !shouldValidate,
            validating: undefined,
          })

        if (!disabled() && validateOnChange) validation.trigger()
      }),
      withConnectHook(() => {
        if (fieldOptions.value().validateOnConnect) validation.trigger()
      }),
    )

    const focus = reatomRecord(fieldInitFocus, `${name}._focus`)
      .extend(
        withActions((focusTarget) => ({
          in: () => focusTarget.merge({ active: true }),
          out: () => focusTarget.merge({ active: false, touched: true }),
        })),
      )
      .extend(
        withComputed((state) => {
          const dirty = isDirty(
            getNormalizedState(target()),
            getNormalizedState(initStateAtom()),
          )
          return state.dirty === dirty ? state : { ...state, dirty }
        }),
      )

    focus.out.extend(
      withCallHook(() => {
        if (!disabled() && fieldOptions.value().validateOnBlur)
          validation.trigger()
      }),
    )

    // The last check, and which of its dependencies `validate` has read.
    const lastCheck = atom<null | { check: AtomLike; from: number }>(
      null,
      `${name}._lastCheck`,
    )

    const validation = reatomRecord(
      fieldInitValidationLess,
      `${name}._validation`,
    )
      .extend(
        withInit(() =>
          fieldOptions.value().shouldValidate
            ? fieldInitValidation
            : fieldInitValidationLess,
        ),
        withComputed((state): FieldValidation => {
          if (!fieldOptions.value().shouldValidate)
            return fieldInitValidationLess

          if (disabled()) return fieldInitValidation

          getValue(target())
          const firstError = peek(validation.errors)[0]?.message
          return state.triggered
            ? { ...state, error: firstError, triggered: false }
            : { ...state, error: firstError }
        }),
        () => ({
          errors: reatomArray<FieldError>([], `${name}.errors`).extend(
            withChangeHook(() =>
              // The hook is delayed, take the last errors of this tick.
              validation.merge({
                error: peek(validation.errors)[0]?.message,
              }),
            ),
          ),
        }),
      )
      .extend((validationTarget) => ({
        // The effect of `trigger` stops with the submit that has called it, so
        // it can miss a change.
        isOutdated: () => {
          const last = peek(lastCheck)
          return (
            !!last &&
            _read(last.check)!
              .pubs.slice(last.from)
              .some((pub) => isFrameOutdated(pub!))
          )
        },
        trigger: action(() => {
          const validationState = validationTarget()
          const caller = top().pubs[0]!

          // This call has aborted a running check, so it starts again.
          if (
            validationState.triggered &&
            !validationState.validating &&
            !validation.isOutdated()
          )
            return validationState

          const { shouldValidate, keepErrorDuringValidating } =
            fieldOptions.value()
          if (!shouldValidate)
            return validationTarget.merge({ triggered: true })

          if (
            typeof validateFn !== 'function' ||
            isStandardSchema(validateFn)
          ) {
            const state = target()
            const result = runValidation({
              validateFn,
              caller,
              validationAtom: validationTarget,
              validationState,
              focus: focus(),
              state: getNormalizedState(state),
              value: getValue(state),
              keepErrorDuringValidating,
            })
            checked.add(_read(target)!)
            return result
          } else {
            return effect(() => {
              const check = addCheck(top(), validationTarget)
              const validationArgs = peek(() => {
                const state = target()
                return {
                  focus: focus(),
                  state: getNormalizedState(state),
                  value: getValue(state),
                  keepErrorDuringValidating:
                    fieldOptions.value().keepErrorDuringValidating,
                }
              })

              lastCheck.set({ check, from: top().pubs.length })
              const result = runValidation({
                check,
                validateFn,
                caller,
                validationAtom: validationTarget,
                validationState,
                ...validationArgs,
              })
              checked.add(_read(target)!)
              return result
            }, `${validationTarget.name}.trigger.validationEffect`)()!
          }
        }, `${validationTarget.name}.trigger`).extend(withAbort()),
      }))
      .extend(
        withActions((validationTarget) => ({
          clearErrors: (...sources: FieldErrorSource[]) => {
            validationTarget.errors.set((errors) =>
              sources.length
                ? errors.filter((e) => !sources.includes(e.source))
                : [],
            )
            return validationTarget()
          },
        })),
      )

    const reset = action((...args: [] | InitStateParams) => {
      target.set(
        args.length
          ? initStateAtom.set(...(args as InitStateParams))
          : initStateAtom(),
      )
      focus.set(fieldInitFocus)

      validation.errors.set([])
      validation.set(fieldInitValidation)
      validation.trigger.abort('reset')
      lastCheck.set(null)
    }, `${name}._reset`)

    return Object.assign(target, {
      focus,
      initState: initStateAtom,
      reset,
      validation,
      disabled,
      elementRef,
      options: fieldOptions,

      __reatomField: true as const,
    })
  }

/**
 * Type guard to check if a value is a field atom extended with
 * {@link withBaseField}.
 *
 * @param thing - The value to check
 * @returns `true` if the value is a {@link FieldLikeAtom}, `false` otherwise
 * @see {@link FieldLikeAtom}
 */
export const isFieldAtom = (thing: any): thing is FieldLikeAtom =>
  thing?.__reatomField === true
