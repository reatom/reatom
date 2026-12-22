import { expect, test } from 'vitest'

import { type Faults, runSchedule } from './schedules.ts'

const run = async (from: number, to: number, faults?: Faults) => {
  const total = { issued: 0, refused: 0, drifts: 0, omitted: 0 }
  const problems: string[] = []
  for (let seed = from; seed < to; seed++) {
    const result = await runSchedule(seed, { faults })
    total.issued += result.issued
    total.refused += result.refused
    total.drifts += result.drifts
    total.omitted += result.seen.omitted
    problems.push(...result.problems.map((text) => `seed ${seed}: ${text}`))
  }
  return { ...total, problems }
}

test('two clients and the server end with one state', async () => {
  const { problems, drifts, issued, refused, omitted } = await run(0, 500)
  expect(problems).toEqual([])
  expect(drifts).toBe(0)
  expect(issued).toBeGreaterThan(5000)
  expect(refused).toBeGreaterThan(100)
  // Most answers need no state.
  expect(omitted).toBeGreaterThan(5000)
}, 60_000)

test('an unrecorded input is noticed, and the copies still converge', async () => {
  const { problems, drifts } = await run(0, 50, { unrecorded: true })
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
