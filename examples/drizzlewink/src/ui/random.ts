/** Repeatable scatter, so a scene looks the same on each visit. */
export function scatter(seed: number) {
  return (i: number) => {
    const value = Math.sin(i * 127.1 + seed * 311) * 43758.5
    return value - Math.floor(value)
  }
}
