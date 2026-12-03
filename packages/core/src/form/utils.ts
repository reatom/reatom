import { isError } from '../core'

export const toError = (thing: unknown) =>
  isError(thing) ? thing.message : String(thing ?? 'Unknown error')
