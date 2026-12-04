import { isError } from '../utils'

export const toError = (thing: unknown) =>
  isError(thing) ? thing.message : String(thing ?? 'Unknown error')
