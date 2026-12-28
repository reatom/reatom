const BATCH_MS = 12
const ROUNDS = 15

const page = document.querySelector('#page')
const params = new URLSearchParams(location.search)
// `core/<number>.html` holds everything in one file and passes it here. Without it,
// the page reads the number from its address, as `core/index.html?pr=<number>` did.
const embedded = window.preview
const pr = embedded?.pr ?? params.get('pr')
const control = embedded ? location.hash === '#control' : params.has('control')

const repo = 'https://github.com/reatom/reatom'
const packageUrl = (name, commit) => `https://pkg.pr.new/${name}@${commit}`
const short = (commit) => commit.slice(0, 8)

function h(tag, props, ...children) {
  const element = Object.assign(document.createElement(tag), props)
  element.append(...children.filter((child) => child != null))
  return element
}
const link = (href, text) => h('a', { href }, text)
const pageLink = (number, text) => link(embedded?.pageUrl(number) ?? `?pr=${number}`, text)
/** Switches between the real builds and the same build on every side. */
const controlLink = (text) =>
  embedded
    ? h('button', { className: 'link', onclick: toggleControl }, text)
    : link(control ? `?pr=${pr}` : `?pr=${pr}&control`, text)
function toggleControl() {
  location.hash = control ? '' : 'control'
  location.reload()
}
const pause = () => new Promise((resolve) => setTimeout(resolve))
const median = (values) => values.toSorted((a, b) => a - b)[values.length >> 1]

function formatTime(ms) {
  if (ms >= 1) return `${ms.toPrecision(3)} ms`
  if (ms >= 1e-3) return `${(ms * 1e3).toPrecision(3)} µs`
  return `${(ms * 1e6).toPrecision(3)} ns`
}
function formatChange(before, after) {
  const ratio = before / after
  if (ratio >= 10) return `${Math.round(ratio).toLocaleString('en')}× faster`
  if (ratio <= 0.1) return `${Math.round(1 / ratio).toLocaleString('en')}× slower`
  const percent = Math.round((after / before - 1) * 100)
  return percent === 0 ? 'same' : `${percent > 0 ? '+' : '−'}${Math.abs(percent)}% time`
}

// The first two builds travel with the page. A single manifest pins the third
// for every comparison. Download only the packages needed by this scenario.
const source = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(location.origin)
  ? location.origin
  : 'https://raw.githubusercontent.com/reatom/reatom/explore/previews'

async function combinedBuild(reference) {
  const read = async (path) => {
    const response = await fetch(source + '/' + path, { signal: AbortSignal.timeout(15000) })
    if (!response.ok) throw Error(`${path} returned ${response.status}`)
    return response
  }
  const { commit, packages } = await (await read('core/combined.json')).json()
  if (commit === null) return null
  if (!/^[0-9a-f]{40}$/.test(commit)) throw Error('Invalid combined commit')
  const built = {}
  const names = new Set([...Object.keys(reference.packages), ...Object.keys(reference.built ?? {})])
  await Promise.all([...names].map(async (name) => {
    if (!name.startsWith('@reatom/')) {
      built[name] = reference.built[name]
      return
    }
    const pkg = name.slice('@reatom/'.length)
    const sha256 = packages[pkg]
    if (!/^[0-9a-f]{64}$/.test(sha256)) throw Error('No verified build for ' + name)
    const entry = ['core', 'jsx'].includes(pkg) ? 'index' : 'browser'
    const file = `packages/${pkg}/${commit}/${entry}.js.gz`
    const bytes = new Uint8Array(await (await read(file)).arrayBuffer())
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
    const code = await new Response(stream).text()
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code))
    const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
    if (hex !== sha256) throw Error('File hash mismatch for ' + name)
    built[name] = { file, sha256, code }
  }))
  return { label: 'All fixes', branch: 'explore/kernel-together', commit, packages: {}, built }
}

async function start() {
  if (!/^\d+$/.test(pr ?? '')) {
    page.replaceChildren(
      h('h1', {}, 'Reatom before / after'),
      h(
        'form',
        {},
        h('label', {}, 'Pull request ', h('input', { name: 'pr', inputMode: 'numeric' })),
        h('button', {}, 'Open'),
      ),
    )
    return
  }

  const scenarioUrl = embedded?.scenarioUrl ?? new URL(`prs/${pr}.js`, import.meta.url).href
  const { default: config } = await import(scenarioUrl)
  const compareAll = embedded && pr !== '1462' && config.builds.length === 2
  let pending = ''
  if (compareAll && !control) {
    config.builds = config.builds.map((build, i) => ({ ...build, label: i ? 'This PR' : 'v1001' }))
    try {
      const combined = await combinedBuild(config.builds[1])
      if (combined) config.builds.push(combined)
      else pending = 'Waiting for the new combined build.'
    } catch (error) {
      pending = 'Combined build unavailable. ' + error.message
    }
  }
  // The control runs the first build on every side: it shows the noise.
  const builds = control
    ? config.builds.map((_, i) => ({ ...config.builds[0], label: `Control ${i + 1}` }))
    : config.builds

  document.title = `#${pr} before / after`
  const status = h('p', { className: 'status', role: 'status' }, 'Loading the builds…')
  const again = h('button', { disabled: true }, 'Run again')
  const timed = config.scenarios.some(({ time }) => time)
  const builtNames = Object.keys(config.builds[0].built ?? {})
  const localCore = builtNames.includes('@reatom/core')
  const scores = builds.map(() => h('small', { className: 'score' }))
  const proof = h('tbody')
  const results = h('tbody')
  const framesBox = h('div', { id: 'frames', className: config.demo ? 'visible' : '' })
  const steps = h('div', { id: 'steps', className: 'bar' })
  const phone = matchMedia('(max-width: 46rem)')
  const demo = compareAll && config.demo
    ? h('details', { open: !phone.matches, className: 'demo' },
        h('summary', {}, 'Try the example'), steps, framesBox)
    : config.demo ? h('div', {}, steps, framesBox) : framesBox
  if (compareAll && config.demo) {
    phone.addEventListener('change', () => { demo.open = !phone.matches })
  }
  page.replaceChildren(...[
    h('h1', {}, config.title),
    h(
      'p',
      {},
      link(`${repo}/pull/${pr}`, `Pull request #${pr}`),
      '. ',
      config.summary,
    ),
    pending ? h('p', { className: 'note' }, link(repo + '/pull/1462', 'All fixes · #1462'), ' · ', pending) : null,
    config.state ? h('p', { className: 'error' }, h('strong', {}, config.state)) : null,
    demo,
    h(
      'p',
      { className: 'note' },
      h('strong', {}, 'This page is only a demonstration. '),
      timed
        ? 'Times come from your browser and your machine, and other tabs change them. The measured result is in '
        : 'The full evidence is in ',
      config.artifact
        ? link(config.artifact, config.evidenceLabel ?? 'the artifact of the pull request')
        : 'the artifacts of each pull request',
      '. ',
      control
        ? controlLink('Compare the real builds')
        : controlLink('Run the same build on every side'),
      control ? '.' : timed ? ' to see how large the noise is.' : ' as a control.',
    ),
    h('div', { className: 'bar' }, status, again),
    h(
      'div',
      { className: 'scroll' },
      h(
        'table',
        { id: 'results', className: compareAll ? 'compare' : '' },
        h(
          'thead',
          {},
          h(
            'tr',
            {},
            h('th', {}, 'Scenario'),
            ...builds.map((build, i) =>
              h('th', {}, build.label, h('br'), link(`${repo}/commit/${build.commit}`, short(build.commit)), scores[i]),
            ),
            pending ? h('th', {}, 'All fixes', h('small', {}, 'Pending')) : null,
          ),
        ),
        results,
      ),
    ),
    h('h2', {}, 'What runs on each side'),
    h(
      'p',
      {},
      compareAll && !control
        ? 'Each build runs in a separate frame. It verifies the SHA-256 digest and checks the imported module. All fixes uses the shared package files of #1462 when available.'
        : localCore
        ? 'This page contains both builds. We ran npx tsdown in packages/core at each commit with its locked dependencies. Each iframe has separate global state. It checks the SHA-256 of its file and verifies that the scenarios use that exact module.'
        : 'Each side is an iframe with its own global state. It downloads the package that CI published for the commit, compares its SHA-256 with the pinned one, and imports exactly these bytes. Then it checks that the scenarios use the module made from these bytes. If a check fails, the page shows an error and no results.',
    ),
    builtNames.length && !localCore
      ? h(
          'p',
          {},
          h('strong', {}, `${builtNames.join(' and ')} was built from the source for this page, and not taken from a published build. `),
          'CI does not publish it. The file is a part of this page, and it goes through the same check.',
        )
      : null,
    h(
      'div',
      { className: 'scroll' },
      h(
        'table',
        { id: 'proof' },
        h(
          'thead',
          {},
          h('tr', {}, ...['Side', 'Commit', 'Package', 'SHA-256 of the file'].map((text) => h('th', {}, text))),
        ),
        proof,
      ),
    ),
    ...(config.notes ?? []).map((note) => h('p', {}, note)),
    config.commands ? h('h2', {}, config.commands.title) : null,
    config.commands ? h('pre', {}, config.commands.text) : null,
  ].filter(Boolean))

  const frames = await Promise.all(
    builds.map(async (build) => {
      const frame = h('iframe', { src: embedded?.frameUrl ?? 'frame.html', title: build.label })
      if (config.demoHeight) frame.style.height = config.demoHeight
      const loaded = new Promise((resolve) => (frame.onload = resolve))
      framesBox.append(h('figure', {}, h('figcaption', {}, `${build.label} ${short(build.commit)}`), frame))
      await loaded
      const published = build.published ?? build.commit
      const info = await frame.contentWindow.loadBuild(
        [
          ...Object.entries(build.packages).map(([name, sha256]) => ({
            name,
            sha256,
            url: packageUrl(name, published),
          })),
          ...Object.entries(build.built ?? {}).map(([name, { file, sha256, code }]) => ({
            name,
            sha256,
            code: code ?? embedded.files[file],
          })),
        ],
        scenarioUrl,
      )
      return { build, published, window: frame.contentWindow, ...info }
    }),
  )
  const isolated = new Set(frames.map((frame) => frame.runtime)).size === frames.length
  if (!isolated) throw new Error('Two sides share the global state of Reatom')
  proof.replaceChildren(
    ...frames.flatMap(({ build, published }) => {
      const row = (hash, ...source) =>
        h(
          'tr',
          {},
          h('th', {}, build.label),
          h('td', {}, link(`${repo}/commit/${build.commit}`, short(build.commit)), ` ${build.branch}`),
          h('td', {}, ...source),
          h('td', {}, h('code', { title: hash }, hash.slice(0, 16)), ' as pinned'),
        )
      return [
        ...Object.entries(build.packages).map(([name, hash]) =>
          row(
            hash,
            link(packageUrl(name, published), `${name}@${short(published)}`),
            published === build.commit ? null : h('small', {}, ` ${build.why}`),
          ),
        ),
        ...Object.entries(build.built ?? {}).map(([name, { file, sha256 }]) =>
          row(
            sha256,
            link(`${repo}/blob/explore/previews/${file}`, name),
            h('small', {}, name.startsWith('@reatom/') ? ` built from the source of ${short(build.commit)}` : ' shared dependency'),
          ),
        ),
      ]
    }),
  )

  if (config.demo) {
    // The check script presses the buttons in this order.
    document.querySelector('#steps').dataset.order = JSON.stringify(config.demoOrder ?? [])
    const start = () => frames.map(({ window }) => window.startDemo())[0]
    document.querySelector('#steps').replaceChildren(
      ...start().map((name) =>
        h('button', { onclick: () => frames.forEach(({ window }) => window.demoStep(name)) }, name),
      ),
      h('button', { onclick: start }, 'Start again'),
    )
  }

  // Each area has its own part of the table, so the
  // scenarios can run in another order than the one on the page.
  const areas = new Map()
  function addArea({ area: name, expanded = false }) {
    const body = h('tbody', { hidden: !expanded })
    const button = h('button', { className: 'link', ariaExpanded: String(expanded) }, name)
    button.onclick = () => {
      body.hidden = !body.hidden
      button.ariaExpanded = String(!body.hidden)
    }
    const totals = builds.map(() => h('td', { className: 'total' }, '…'))
    const heading = h('tr', { className: 'area' }, h('th', {}, button), ...totals, pending ? h('td', {}, '—') : null)
    document.querySelector('#results').append(h('tbody', {}, heading), body)
    return { body, totals, rows: [], timed: 0 }
  }
  function showTotals() {
    for (const { totals, rows, timed } of areas.values()) {
      const checks = rows.filter((cells) => cells[0].className)
      totals.forEach((total, i) => {
        const right = checks.filter((cells) => cells[i].className === 'right').length
        total.className = `total ${right === checks.length ? 'right' : 'wrong'}`
        total.replaceChildren(h('strong', {}, `${right} of ${checks.length} right`))
        if (timed) total.append(h('small', {}, `and ${timed} speed comparisons`))
      })
    }
  }

  let lastGroup
  const rows = config.scenarios.map(({ name, group, time }) => {
    if (!compareAll && group?.area && !areas.has(group.area)) areas.set(group.area, addArea(group))
    const area = areas.get(group?.area)
    const target = area?.body ?? results
    if (group?.number && group.number !== lastGroup) {
      lastGroup = group.number
      const heading = h(
        'th',
        { colSpan: builds.length + 1, className: 'group' },
        pageLink(group.number, `#${group.number}`),
        ` ${group.title}`,
      )
      target.append(h('tr', {}, heading))
    }
    const cells = builds.map(() => h('td', {}, '…'))
    target.append(h('tr', {}, h('th', {}, name), ...cells, pending ? h('td', { className: 'waiting' }, '—') : null))
    if (area) {
      area.rows.push(cells)
      if (time) area.timed++
    }
    return cells
  })

  // Some scenarios depend on execution order. Move only the finished rows.
  function orderResults() {
    if (!compareAll || control) return
    const repaired = [], preserved = [], limits = []
    for (const cells of rows) {
      const row = cells[0].parentNode
      if (cells[1].className === 'wrong') limits.push(row)
      else if (cells[0].className === 'wrong') repaired.push(row)
      else preserved.push(row)
    }
    results.replaceChildren(...repaired, ...preserved)
    if (limits.length) {
      const label = h('th', { colSpan: 4, className: 'group' }, 'Known limits')
      results.append(h('tr', { className: 'area' }, label), ...limits)
    }
  }

  async function runTime(index, cells) {
    // Each build gets its own batch size, because the timer of a browser is coarse.
    const sizes = []
    for (const { window } of frames) {
      let n = 1
      let spent = 0
      let time = 0
      // Warm up for a few batches, so the engine has optimized the code.
      while (time < BATCH_MS || spent < 4 * BATCH_MS) {
        time = window.runBatch(index, n)
        spent += time
        if (time < BATCH_MS) n = Math.ceil(n * Math.min(8, (1.2 * BATCH_MS) / Math.max(time, 0.05)))
      }
      sizes.push(n)
      await pause()
    }
    const times = frames.map(() => [])
    for (let round = 0; round < ROUNDS; round++) {
      // Interleave the builds and change their order in each round.
      const order = frames.map((_, i) => (i + round) % frames.length)
      for (const i of order) {
        times[i].push(frames[i].window.runBatch(index, sizes[i]) / sizes[i])
      }
      await pause()
    }
    for (const { window } of frames) window.endScenario(index)
    const medians = times.map(median)
    const slowest = Math.max(...medians)
    cells.forEach((cell, i) => {
      const changes = medians
        .slice(0, i)
        .map((before, j) => `${formatChange(before, medians[i])} vs ${builds[j].label}`)
      cell.replaceChildren(
        h('strong', {}, formatTime(medians[i])),
        h('span', { className: 'meter', style: `--part: ${medians[i] / slowest}` }),
        ...changes.map((text) => h('small', {}, text)),
      )
    })
  }

  async function runCheck(index, cells) {
    for (const [i, { window }] of frames.entries()) {
      const { value, ok, text = ok ? 'right' : 'wrong' } = await window.runCheck(index)
      const repaired = i === 2 && compareAll && ok && cells[1].className === 'wrong'
      const diverged = i === 2 && compareAll && ok === false && cells[1].className === 'right'
      const otherFix = {
        1441: '#1468 keeps the error in sync with the cached page.',
        1468: '#1476 ignores the late refresh after the page changes.',
        1473: '#1476 keeps the late failure on its original page.',
        1489: '#1517 disconnects the ID after retry.',
        1512: '#1507 prevents JSON serialization from running the command.',
      }
      const reason = repaired && otherFix[pr] ? otherFix[pr] : diverged
        ? config.scenarios[index].combinedReason ?? (text === 'wrong'
          ? 'Expected the PR result “' + cells[1].querySelector('strong').textContent + '”.'
          : text)
        : text
      cells[i].className = ok == null ? '' : ok ? 'right' : 'wrong'
      cells[i].replaceChildren(
        h('strong', {}, String(value)),
        ok == null ? '' : h('small', {}, `${ok ? '✓' : '✗'} ${reason}`),
      )
      await pause()
    }
  }

  async function run() {
    again.disabled = true
    scores.forEach((score) => { score.textContent = '' })
    document.querySelector('.error[role=alert]')?.remove()
    for (const cell of rows.flat()) {
      cell.className = ''
      cell.textContent = '…'
    }
    for (const [index, scenario] of config.scenarios.entries()) {
      status.textContent = `Running ${index + 1} of ${rows.length}: ${scenario.name}`
      await pause()
      await (scenario.time ? runTime : runCheck)(index, rows[index])
    }
    const checks = config.scenarios.flatMap(({ check }, i) =>
      check && rows[i].some(({ className }) => className) ? [rows[i]] : [],
    )
    showTotals()
    orderResults()
    if (checks.length) scores.forEach((score, i) => {
      const count = checks.filter((cells) => cells[i].className === 'right').length
      score.textContent = `${count}/${checks.length} right`
    })
    const right = builds.map(
      ({ label }, i) => `${label} ${checks.filter((cells) => cells[i].className === 'right').length}`,
    )
    status.textContent = `Done. ${rows.length} scenarios on ${frames.length} builds.${
      checks.length && !compareAll ? ` Right results of ${checks.length}: ${right.join(', ')}.` : ''
    }`
    again.disabled = false
  }
  const start = () =>
    run().catch((error) => {
      // Old values next to an error would look like a result.
      for (const cell of rows.flat()) cell.textContent = '—'
      status.textContent = 'Stopped.'
      again.disabled = false
      fail(error)
    })
  again.onclick = config.reloadToRepeat ? () => location.reload() : start
  await start()
}

function fail(error) {
  console.error(error)
  page.prepend(h('p', { className: 'error', role: 'alert' }, `The preview failed: ${error.message}`))
}
start().catch(fail)
