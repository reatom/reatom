import { hexFromBytes } from './hexFromBytes.ts'

export const mintIdentityId = (): string => {
  if (crypto.randomUUID) return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6]! & 15) | 64
  bytes[8] = (bytes[8]! & 63) | 128
  return hexFromBytes(bytes).replace(/(.{8})(....)(....)(....)/, '$1-$2-$3-$4-')
}

/** UUIDv4 has fixed version and variant bits. Skip both for 64-bit spans. */
export const mintTracePart = (size: 8 | 16): string => {
  const uuid = mintIdentityId()
  const hex =
    size === 8 ? uuid.slice(0, 4) + uuid.slice(-12) : uuid.replaceAll('-', '')
  if (/^0+$/.test(hex)) throw new Error('Empty ID')
  return hex
}
