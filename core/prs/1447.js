import { v1001 } from '../builds.js'

/** Several handlers call the same action, and its subscriber plays a sound. */
function app({ action }) {
  const playSound = action((name) => name, 'playSound')
  let calls = 0
  let sounds = 0
  const stop = playSound.subscribe(() => sounds++)
  return {
    play() {
      calls++
      playSound('click')
    },
    numbers: () => ({ calls, sounds }),
    stop,
  }
}

const sound = (count) => (core) => {
  const { play, numbers, stop } = app(core)
  for (let i = 0; i < count; i++) play()
  core.notify()
  const { sounds } = numbers()
  stop()
  return {
    value: `${sounds} sounds`,
    ok: sounds === count,
    text: sounds === count ? 'right' : `${count} calls, so ${sounds - count} too many`,
  }
}

/** A subscriber is replaced by a new one while the value is computed in a second context. */
function checkTwoContexts({ atom, computed, context, notify, wrap }) {
  const count = atom(0, 'count')
  let job
  const view = computed(() => {
    job?.()
    return count()
  }, 'view')
  const seen = []
  let stopNew
  const stopOld = view.subscribe()
  notify()
  const replaceSubscriber = wrap(() => {
    job = undefined
    stopNew = view.subscribe((value) => seen.push(value))
    stopOld()
  })
  count.set(1)
  context.start(() => {
    job = replaceSubscriber
    view()
  })
  notify()
  for (const value of [2, 3]) {
    count.set(value)
    notify()
  }
  stopNew()
  const ok = seen.at(-1) === 3
  return {
    value: `the new subscriber gets ${seen.join(', ')}`,
    ok,
    text: ok ? 'right' : 'it misses the last changes, 2 and 3',
  }
}

export default {
  title: 'A subscriber gets each action call once',
  summary:
    'One click on the button reaches two handlers, the button and the card, and each of them calls playSound. That is two sounds. “Before” counts four. The table also has a case with two contexts, which an earlier version of this PR broke. The page only counts, it plays no sound.',
  artifact: 'https://github.com/reatom/reatom/pull/1447/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'Earlier version',
      branch: 't3/kernel-deliver-each-action-call-once',
      commit: 'f071e19834f9f63e61a7cfa9055c9817e06b963b',
      packages: {
        '@reatom/core': '9eb8cd098127777042f9e5314981c2c2428970c4ae91cf52291f0d35ea42bbe0',
      },
    },
    {
      label: 'This PR',
      branch: 't3/kernel-deliver-each-action-call-once',
      commit: '7746bf6221ef4c83438da5912e5a376bdb4a8dcc',
      packages: {
        '@reatom/core': '5468c7ff5dbc7e76c0f3d136a2228872b7f80a4c8af9da9b4b5ec393a569de42',
      },
    },
  ],
  demoHeight: '10rem',
  demoOrder: ['Click the button in both cards', 'Click the button in both cards'],
  demo(core, _, root) {
    const { play, numbers, stop } = app(core)
    let clicks = 0
    const card = document.createElement('div')
    card.className = 'card'
    const button = document.createElement('button')
    button.textContent = 'Click me'
    const result = document.createElement('div')
    const show = () => {
      const { calls, sounds } = numbers()
      result.textContent = `Clicks: ${clicks}. Calls: ${calls}. Sounds: ${sounds}`
    }
    button.onclick = () => {
      clicks++
      play()
    }
    // The same click comes here too, because it bubbles.
    card.onclick = () => {
      play()
      // The subscriber runs after both handlers.
      setTimeout(show)
    }
    card.append('A card with a button ', button)
    root.replaceChildren(card, result)
    show()
    return { steps: { 'Click the button in both cards': () => button.click() }, stop }
  },
  scenarios: [
    { name: 'One click, two handlers', check: sound(2) },
    { name: 'Three calls in one tick', check: sound(3) },
    {
      name: 'A closed panel, and an update from before it closed',
      check({ atom, notify }) {
        const count = atom(0, 'count')
        const panel = []
        const close = count.subscribe((value) => panel.push(value))
        const stop = count.subscribe(() => {}) // another part of the page stays open
        count.set(1)
        close()
        notify()
        stop()
        const ok = panel.length === 1
        return {
          value: ok ? 'gets nothing more' : 'still gets the update',
          ok,
        }
      },
    },
    {
      name: 'withCallHook, two calls',
      check({ action, notify, withCallHook }) {
        let hooks = 0
        const run = action(() => {}, 'run').extend(withCallHook(() => hooks++))
        run()
        run()
        notify()
        return { value: `${hooks} callbacks`, ok: hooks === 2 }
      },
    },
    { name: 'Two contexts: a subscriber is replaced while the other context computes', check: checkTwoContexts },
  ],
  notes: [
    'Memory: a page cannot force the browser to collect garbage, so this was measured in Node. 20 subscribed actions were each called with one object. After the delivery, 0 of 20 objects were still in memory, the same as before this pull request. The table is in the artifact.',
  ],
}
