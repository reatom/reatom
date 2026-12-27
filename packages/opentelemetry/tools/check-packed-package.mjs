import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const consumer = await mkdtemp(join(tmpdir(), 'reatom-otel-consumer-'))
const archive = join(consumer, 'opentelemetry.tgz')

try {
  execFileSync('pnpm', ['pack', '--out', archive], {
    cwd: root,
    env: { ...process.env, npm_config_ignore_scripts: 'true' },
  })
  // Install the actual tarball outside the workspace. Only its peer and external
  // dependency come from the existing installation, so no registry is needed.
  await writeFile(
    join(consumer, 'package.json'),
    JSON.stringify({
      private: true,
      dependencies: {
        '@reatom/opentelemetry': 'file:./opentelemetry.tgz',
        '@reatom/core': 'link:' + join(root, 'node_modules/@reatom/core'),
      },
      pnpm: {
        overrides: {
          'web-vitals': 'link:' + join(root, 'node_modules/web-vitals'),
        },
      },
    }),
  )
  execFileSync(
    'pnpm',
    [
      'install',
      '--offline',
      '--ignore-scripts',
      '--no-frozen-lockfile',
      '--strict-peer-dependencies',
    ],
    {
      cwd: consumer,
      stdio: 'inherit',
    },
  )
  const installed = join(consumer, 'node_modules/@reatom/opentelemetry')
  const manifest = JSON.parse(
    await readFile(join(installed, 'package.json'), 'utf8'),
  )
  assert.doesNotMatch(manifest.peerDependencies['@reatom/core'], /^workspace:/)
  // Resolve declarations through both export conditions, without source aliases.
  const types = `
    import { atom } from '@reatom/core'
    import {
      reatomAnalyticsLite, liteMonitoring, analyticsLiteToOtlp,
      withWebEvents, withWebAnalyticsPreset, withOTLP, withUrlSanitization,
      withBrowserNetworkMonkeypatch, aggregateRequests
    } from '@reatom/opentelemetry'
    const lite = reatomAnalyticsLite({endpoint: '/analytics', monitoring: liteMonitoring()})
    const state: { consent: boolean; currentView: string | null } = lite()
    lite.extend(model => ({ canSend: model.consent }))
    lite.setConsent(true)
    lite.extend(withWebEvents({ scroll: { thresholds: [25, 75] } })).webScroll?.setFalse()
    lite.track('signup')
    lite.dispose()
    analyticsLiteToOtlp('[]', 'consumer')
    import { reatomOpentelemetry, runWithSpanContext, withConsent, withWebAnalytics, readEarlyWebAnalytics, installEarlyWebAnalytics } from '@reatom/opentelemetry'
    const policy = atom({ diagnostics: true }, 'policy')
    const tracer = reatomOpentelemetry({
      name: 'consumer', serviceName: 'test', instrumentation: 'root',
    }).extend(withConsent(policy))
    const discard: () => void = installEarlyWebAnalytics({consent: true, navigationEvent: 'swap'})
    tracer.extend(withWebAnalytics({early: readEarlyWebAnalytics({filter: (kind, path) => kind !== 'resource' && path !== '/private'})}))
    const full = reatomOpentelemetry({name: 'full', serviceName: 'test'}).extend(
      withOTLP({endpoint: '/otel', priority: true}),
      withUrlSanitization({uuid: true, query: []}),
      withWebAnalyticsPreset({consent: true, scroll: {thresholds:[25, 50, 90]}}),
      withBrowserNetworkMonkeypatch({aggregate: aggregateRequests({transferSize: true})}),
    )
    full.analytics.track('signup')
    discard()
    const result: number = runWithSpanContext(tracer, undefined, () => 1)
    tracer.consentSource.set({ diagnostics: false })
    // @ts-expect-error A missing permission must not become an implicit grant.
    tracer.consentSource.set({})
  `
  for (const ext of ['mts', 'cts']) {
    await writeFile(join(consumer, 'check.' + ext), types)
  }
  execFileSync(
    'tsc',
    [
      '--noEmit',
      '--strict',
      '--skipLibCheck',
      '--module',
      'nodenext',
      '--target',
      'esnext',
      'check.mts',
      'check.cts',
    ],
    { cwd: consumer, stdio: 'inherit' },
  )
  for (const condition of ['import', 'require']) {
    const entry = manifest.exports['.'][condition]
    assert.ok((await readFile(join(installed, entry.types))).length)
    const load =
      condition === 'import'
        ? "import { reatomTelemetry, reatomRecordSink, earlyWebAnalyticsScript, reatomAnalyticsLite } from '@reatom/opentelemetry'"
        : "const { reatomTelemetry, reatomRecordSink, earlyWebAnalyticsScript, reatomAnalyticsLite } = require('@reatom/opentelemetry')"
    const smoke = `
      ${load}
      const analytics = reatomAnalyticsLite({endpoint: '/analytics'})
      if (analytics().consent || analytics.currentView() !== null || !analytics.track.__reatom) throw new Error('Invalid Reatom analytics model')
      analytics.dispose()
      const head = earlyWebAnalyticsScript({ consent: true })
      const win = new EventTarget()
      Function('window', 'location', head)(win, {pathname: '/start'})
      const rows = win[Symbol.for('reatom.early.v1')]()
      if (rows.length !== 1 || rows[0][2] !== '/start') throw new Error('Packed early capture failed')
      const records = reatomRecordSink()
      const telemetry = reatomTelemetry({ name: 'smoke', resource: {}, sink: records.sink })
      telemetry.log('packed')
      if (records()[0]?.eventName !== 'packed') throw new Error('Packed log missing')
      telemetry.dispose()
    `
    const type = condition === 'import' ? 'module' : 'commonjs'
    execFileSync(process.execPath, ['--input-type=' + type, '--eval', smoke], {
      cwd: consumer,
      stdio: 'inherit',
    })
    console.log('Packed consumer passed:', type)
  }
} finally {
  await rm(consumer, { recursive: true, force: true })
}
