const bar = document.querySelector('#bar')
const frame = document.querySelector('#gallery')
const repo = 'https://github.com/reatom/reatom'
const pr = new URLSearchParams(location.search).get('pr')

function h(tag, props, ...children) {
  const element = Object.assign(document.createElement(tag), props)
  element.append(...children.filter((child) => child != null))
  return element
}

async function start() {
  if (!/^\d+$/.test(pr ?? '')) throw new Error('Add ?pr=<number> to the address')
  const { default: config } = await import(new URL(`prs/${pr}.js`, import.meta.url).href)
  document.title = `Gallery preview of #${pr}`
  window.sampleFolder = config.sample

  const atoms = h('span', { id: 'atoms' })
  const buttons = config.builds.map((build) =>
    h('button', { onclick: () => open(build) }, `${build.label} ${build.commit.slice(0, 8)}`),
  )
  // Browsers block the folder dialog inside a frame of another site.
  const own = h('input', { type: 'checkbox', disabled: !window.showDirectoryPicker || window.top !== window })
  let current

  function open(build) {
    current = build
    atoms.textContent = ''
    buttons.forEach((button, i) =>
      button.setAttribute('aria-pressed', config.builds[i] === build),
    )
    frame.name = own.checked ? 'own-folder' : 'sample-folder'
    frame.contentWindow.name = frame.name
    frame.src = `builds/${build.commit}/preview.html`
  }
  own.onchange = () => open(current)
  if (config.fact) {
    // Reads one fact from the page of the gallery, which is on the same site.
    setInterval(() => {
      const text = config.fact(frame.contentDocument)
      if (atoms.textContent !== text) atoms.textContent = text
    }, 500)
  }

  addEventListener('message', ({ origin, source, data }) => {
    if (origin !== location.origin || source !== frame.contentWindow) return
    const counts = data.atomsPerImage
    if (!counts || !config.showAtoms) return
    const total = counts.reduce((a, b) => a + b, 0)
    atoms.textContent = `${counts.length} images created ${total} atoms and actions: ${Math.round(total / counts.length)} for each image`
  })

  bar.replaceChildren(
    h('a', { href: `${repo}/pull/${pr}` }, `#${pr}`),
    ...buttons,
    h('p', { className: 'grow' }, config.summary, ' Press “Open folder”: it opens generated photos.'),
    h('label', { title: 'Open the preview in its own tab to use this' }, own, ' Use my own folder'),
    atoms,
    h('p', {}, 'Commits: ', ...config.builds.flatMap((build, i) => [
      i ? ', ' : '',
      h('a', { href: `${repo}/commit/${build.commit}` }, build.commit.slice(0, 8)),
      ` ${build.branch}`,
    ]), '. Reatom packages are from the same commit, other packages from its lockfile. Developing RAW files does not work on this host.'),
  )
  open(config.builds.at(-1))
}
start().catch((error) => {
  console.error(error)
  bar.replaceChildren(h('p', { role: 'alert' }, `The preview failed: ${error.message}`))
})
