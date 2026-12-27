import assert from 'node:assert/strict'
import console from 'node:console'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath, URL } from 'node:url'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'

const pkg = fileURLToPath(new URL('../', import.meta.url))
// Optional consumer directory resolves real packed dependencies as an application would.
const consumer = process.argv[2] && resolve(process.argv[2])
const require = createRequire(import.meta.url)
const vitest = createRequire(require.resolve('vitest/package.json'))
const { build, version } = createRequire(vitest.resolve('vite'))('esbuild')

const lite = (options = '', extraImport = '', extension = '') => `
  import { reatomAnalyticsLite, ${extraImport} } from '@reatom/opentelemetry'
  const client = reatomAnalyticsLite({
    endpoint: '/analytics', consent: true, ${options}
  })${extension && '.extend(' + extension + ')'}
  client.track('signup')
  await client.flush()
`

const otlp = (factory, extensions = '', example = '') => `
  import {
    ${factory}, withOTLP, withWebAnalytics, withWebAnalyticsPreset,
    withBrowserErrors, withBrowserNetworkMonkeypatch, withWebVitals,
    withBrowserPerformance, withBrowserMetadata, withBrowserActions,
    withUrlSanitization, aggregateRequests, withJsxInteractions, readEarlyWebAnalytics
  } from '@reatom/opentelemetry'
  const otel = ${factory}({
    name: '16lab.ru', serviceName: '16lab.ru',
    keepRecords: false, captureValues: false
  }).extend(withOTLP({ endpoint: location.origin + '/otel' }), ${extensions})
  ${example}
  await otel.flush()
`

const browser = 'reatomBrowserTelemetry'
const tracer = 'reatomOpentelemetry'
const signup = "otel.analytics.track('signup')"
const monitoring = `
  withBrowserErrors(), withBrowserNetworkMonkeypatch(),
  withWebVitals(), withBrowserPerformance({ resources: true })
`

// A portable Reatom-only approximation of the site. Keep JSX and Astro in
// the fixture so the additional cost of integrating the collectors is visible.
const sitePreset = `withWebAnalyticsPreset({
  consent: true, navigation: 'manual', captureErrorDetails: true,
  early: readEarlyWebAnalytics()
})`
const astro = `
  onEvent(document, 'astro:after-swap', () => otel.analytics.pageView())
  ${signup}
`
const site = (analytics) => {
  const extensions = `
    withUrlSanitization({ uuid: true, query: [], hash: false }),
    withBrowserMetadata(),
    ${analytics ? sitePreset : 'withBrowserErrors()'}
  `
  const integration = `
    import { jsxEvent } from '@reatom/jsx'
    import { onEvent } from '@reatom/core'
    const ignoreUrl = url => url.pathname.startsWith('/otel/')
    otel.extend(
      withJsxInteractions(jsxEvent), withWebVitals(),
      withBrowserPerformance({ format: 'events', ignoreUrl }),
      withBrowserActions(),
      withBrowserNetworkMonkeypatch({
        aggregate: aggregateRequests({ transferSize: true }), ignoreUrl,
        propagateTraceparent: url =>
          url.origin === location.origin && url.pathname.startsWith('/api/sync/')
      })
    )
    ${analytics ? astro : ''}
  `
  return otlp(tracer, extensions, integration)
}

const profiles = [
  ['Lite', lite(), 5000],
  [
    'Lite + links/files/forms',
    lite('outboundLinks: true, fileDownloads: true, formSubmissions: true'),
    5000,
  ],
  [
    'Lite + monitoring',
    lite('monitoring: liteMonitoring()', 'liteMonitoring'),
    15000,
  ],
  ['Lite + scroll', lite('', 'withWebScroll', 'withWebScroll()'), 5000],
  ['Lite + all DOM collectors', lite('', 'withWebEvents', 'withWebEvents()')],
  ['Browser + OTLP', otlp(browser)],
  [
    'Web analytics + OTLP',
    otlp(browser, 'withWebAnalytics({ consent: true })', signup),
    5000,
  ],
  [
    'Preset + OTLP',
    otlp(browser, 'withWebAnalyticsPreset({ consent: true })', signup),
    5000,
  ],
  ['Monitoring + OTLP', otlp(browser, monitoring), 15000],
  [
    'Monitoring + metadata/actions + OTLP',
    otlp(browser, monitoring + ', withBrowserMetadata(), withBrowserActions()'),
    15000,
  ],
  ['Debugging + OTLP', otlp(tracer), 35000],
  [
    'Debugging + analytics + OTLP',
    otlp(tracer, 'withWebAnalytics({ consent: true })', signup),
    35000,
  ],
  ['Site without analytics', site(false)],
  ['Site with preset', site(true)],
]

console.log(`Node ${process.version}, esbuild ${version}, bytes`)
const rows = []
for (const core of ['shared', 'bundled']) {
  for (const [profile, contents, target] of profiles) {
    const { outputFiles, metafile } = await build({
      absWorkingDir: consumer || pkg,
      stdin: { contents, resolveDir: consumer || pkg },
      alias: consumer
        ? {}
        : {
            '@reatom/opentelemetry': resolve(pkg, 'src/index.ts'),
            '@reatom/jsx': resolve(pkg, '../jsx/src/index.ts'),
            ...(core === 'bundled' && {
              '@reatom/core': resolve(pkg, '../core/src/index.ts'),
            }),
          },
      external: core === 'shared' ? ['@reatom/core'] : [],
      platform: 'browser',
      target: 'es2022',
      format: 'esm',
      bundle: true,
      minify: true,
      treeShaking: true,
      legalComments: 'none',
      define: { 'process.env.NODE_ENV': '"production"' },
      write: false,
      metafile: true,
    })
    assert.equal(outputFiles.length, 1)
    const code = outputFiles[0].contents
    const gzip = gzipSync(code, { level: 9 }).length
    const brotli = brotliCompressSync(code, {
      params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
    }).length
    if (
      target &&
      core === 'shared' &&
      (profile.startsWith('Lite') || profile.startsWith('Debugging'))
    )
      assert.ok(
        gzip <= target,
        `${profile}: ${gzip} > ${target} gzip bytes with shared Core`,
      )
    rows.push({
      core,
      profile,
      minified: code.length,
      gzip,
      brotli,
      target: target ?? '-',
      status: !target ? '-' : gzip <= target ? 'OK' : `+${gzip - target}`,
    })

    // Only modules contributing output count. The barrel also resolves
    // server and tracer modules that tree shaking must entirely discard.
    const [output] = Object.values(metafile.outputs)
    const inputs = Object.keys(output.inputs).filter(
      (path) => output.inputs[path].bytesInOutput && path !== '<stdin>',
    )
    if (consumer) {
      const coreRoots = new Set(
        inputs
          .filter((path) => path.includes('@reatom/core/dist/'))
          .map((path) => path.split('/dist/')[0]),
      )
      assert.equal(coreRoots.size, core === 'bundled' ? 1 : 0, profile)
    }
    const normalized = inputs.map((path) =>
      consumer
        ? path
            .replace(/^.*@reatom\/core\/dist\//, '../core/src/')
            .replace(/^.*@reatom\/opentelemetry\/dist\//, 'src/')
            .replace(/\.js$/, '.ts')
        : path,
    )
    assert.equal(
      output.imports.some(({ path }) => path === '@reatom/core'),
      core === 'shared',
      profile,
    )
    assert.equal(
      normalized.some((path) => path.startsWith('../core/src/')),
      core === 'bundled',
      profile,
    )
    if (profile.startsWith('Lite')) {
      assert.ok(
        output.imports.every(({ path }) => path === '@reatom/core'),
        profile,
      )
      assert.ok(normalized.includes('src/lite/client.ts'), profile)
      const withMonitoring = profile === 'Lite + monitoring'
      assert.equal(
        inputs.some((path) => path.includes('/web-vitals/')),
        withMonitoring,
        profile,
      )
      for (const path of normalized) {
        if (path.startsWith('../core/src/')) continue
        if (withMonitoring && path.includes('/web-vitals/')) continue
        if (path === 'src/web-events/dom.ts') continue
        if (
          profile === 'Lite + scroll' &&
          /^src\/web-events\/(index|scroll)\.ts$/.test(path)
        )
          continue
        if (
          profile === 'Lite + all DOM collectors' &&
          /^src\/web-events\/(index|scroll|clicks|field|forms|impressions)\.ts$/.test(
            path,
          )
        )
          continue
        assert.match(
          path,
          withMonitoring
            ? /^src\/lite\/(client|protocol|monitoring)\.ts$/
            : /^src\/lite\/(client|protocol)\.ts$/,
          profile + ': ' + path,
        )
      }
    } else {
      assert.ok(normalized.includes('src/otlp/runtime.ts'), profile)
    }
  }
}
console.table(rows)
