import type { FieldValidation } from './withBaseField'

export const abortedChecks = new WeakSet<FieldValidation>()

export const toError = (thing: unknown) =>
  thing instanceof Error ? thing.message : String(thing ?? 'Unknown error')
