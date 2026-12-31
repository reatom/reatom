import { expect, test } from 'vitest'

import { type Faults, runSchedule } from './schedules.ts'

const run = async (
  from: number,
  to: number,
  faults?: Faults,
  restores?: boolean,
) => {
  const total = { issued: 0, drifts: 0, omitted: 0 }
  const seen: Record<string, number> = {}
  const problems: string[] = []
  for (let seed = from; seed < to; seed++) {
    const result = await runSchedule(seed, { faults, restores })
    total.issued += result.issued
    total.drifts += result.drifts
    total.omitted += result.seen.omitted ?? 0
    for (const key in result.seen) {
      seen[key] = (seen[key] ?? 0) + result.seen[key]!
    }
    problems.push(...result.problems.map((text) => `seed ${seed}: ${text}`))
  }
  return { ...total, seen, problems }
}

test('every edit is saved or told, and all copies end equal', async () => {
  const { problems, issued, omitted, seen } = await run(0, 500)
  expect(problems).toEqual([])
  expect(issued).toBeGreaterThan(5000)
  // Most answers need no state.
  expect(omitted).toBeGreaterThan(5000)
  // The schedules contain what they are for.
  for (const key of [
    'upgrade',
    'unknown',
    'secondTab',
    'closedWithEdits',
    'closedAtOnce',
    'reconnect',
    'notKept',
  ]) {
    expect(seen[key], key).toBeGreaterThan(200)
  }
  expect(seen.restore).toBeGreaterThan(20)
  expect(seen.unsure).toBeGreaterThan(20)
}, 60_000)

test('without a restored backup nothing is in doubt and nothing drifts', async () => {
  const { problems, drifts, seen } = await run(0, 200, {}, false)
  expect(problems).toEqual([])
  expect(drifts).toBe(0)
  expect(seen.unsure).toBeUndefined()
}, 30_000)

test('an unrecorded input is noticed, and the copies still converge', async () => {
  const { problems, drifts } = await run(0, 100, { unrecorded: true }, false)
  expect(drifts).toBeGreaterThan(10)
  // A replay on the same device reads another date too. Nothing else is wrong.
  expect(problems.length).toBeGreaterThan(0)
  expect(
    problems.filter(
      (text) => !text.endsWith('a restart changed the shown state'),
    ),
  ).toEqual([])
}, 30_000)

test('the checks see a server that forgets which commands it has', async () => {
  const { problems } = await run(0, 50, { forgetful: true })
  const twice = problems.filter((text) => text.endsWith('a command ran twice'))
  expect(twice.length).toBeGreaterThan(10)
}, 30_000)

test('the checks see two tabs that use one journal', async () => {
  const { problems } = await run(0, 50, { noLocks: true })
  expect(
    problems.filter((text) => text.includes('neither saved nor told')).length,
  ).toBeGreaterThan(10)
}, 30_000)
