import type { FieldValidation, RecordAtom, ValidationAtom } from '../'
import { action } from '../'

export const abortedChecks = new WeakSet<FieldValidation>()

export const toError = (thing: unknown) =>
  thing instanceof Error ? thing.message : String(thing ?? 'Unknown error')

/** Runs the check of an array that is not changed itself. */
export const _repeatArrayCheck = /* @__PURE__ */ action(
  (validation: ValidationAtom) => {
    const target = validation as unknown as RecordAtom<FieldValidation>
    target.merge({ triggered: false })
    validation.trigger()
  },
  'form.repeatArrayCheck',
)
