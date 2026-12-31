import { expect, test, vi } from 'vitest'

import { reatomTestTelemetry } from './test-helpers.ts'
import { withWatchHealth } from './watchHealth.ts'

test('health checkpoints emit deltas, respect disable and do not self-sustain', async () => {
  const otel = reatomTestTelemetry({ name: 'health', endpoint: null }).extend(
    withWatchHealth(),
  )
  const health = () =>
    otel
      .records()
      .filter((r) => r.type === 'log' && r.eventName === 'watch.health')
  const start = Date.now()
  const clock = vi.spyOn(Date, 'now').mockReturnValue(start)
  try {
    otel.log('app.test')
    await otel.flush()
    expect(health()).toHaveLength(1)
    expect(health()[0]!.attributes['watch.dropped']).toBe(0)
    clock.mockReturnValue(start + 31000)
    await otel.flush()
    expect(health()).toHaveLength(1)
    otel.log('app.test')
    await otel.flush()
    expect(health()[1]!.attributes['watch.captured']).toBe(1)
    otel.watchHealth.setFalse()
    clock.mockReturnValue(start + 62000)
    otel.log('app.test')
    await otel.flush()
    expect(health()).toHaveLength(2)
  } finally {
    clock.mockRestore()
    otel.dispose()
  }
})
