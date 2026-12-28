import { example, tick } from '../revisit.js'

const build = (label, branch, commit, sha256) => ({
  label, branch, commit, packages: {},
  built: { '@reatom/core': { file: `packages/core/${commit}/index.js.gz`, sha256 } },
})

const socketCheck = (retries) => async ({ atom, computed, isConnected, withAsyncData, withConnectHook }) => {
  const events = []
  const socket = atom(1, 'socket').extend(withConnectHook(() => {
    events.push('open')
    return () => { events.push('close') }
  }))
  const list = computed(async () => socket(), 'list').extend(withAsyncData({ initState: 0 }))
  const stop = list.data.subscribe()
  await tick()
  for (let i = 0; i < retries; i++) {
    list.retry()
    await tick()
  }
  const stayedOpen = events.join() === 'open' && isConnected(socket)
  stop()
  await tick()
  return {
    value: isConnected(socket) ? 'Socket still open' : 'Socket closed',
    ok: stayedOpen && !isConnected(socket) && events.join() === 'open,close',
    text: events.join(' → '),
  }
}

const actionCheck = (field, form = false) => async ({ action, withAsync, reatomForm, _read }) => {
  const save = form
    ? reatomForm({ title: 'Milk' }, { onSubmit: async () => {} }).submit
    : action(async () => true, 'save').extend(withAsync())
  const counts = []
  for (let i = 0; i < 4; i++) {
    const stop = save[field].subscribe()
    await save()
    await tick()
    stop()
    await tick()
    counts.push(_read(save).subs.length)
  }
  return { value: counts.join(', '), ok: counts.every(n => n === 0), text: 'Subscribers after each visit' }
}

const changeView = ({ atom, computed, notify, reset }) => {
  const id = atom(1, 'id')
  const item = computed(() => id(), 'item')
  const leave = computed(() => item(), 'firstView').subscribe()
  reset(item)
  leave()
  const view = computed(() => item(), 'nextView')
  const stop = view.subscribe()
  notify()
  id.set(2)
  notify()
  const value = view()
  stop()
  return { value: 'Item ' + value, ok: value === 2, text: 'The new view should show item 2' }
}

export default {
  title: 'Does the socket close when you leave the list?',
  summary: 'The list reads a simulated socket. Retry the request and leave the list. The connection should stay open through the retry and close once when you leave.',
  artifact: 'https://github.com/reatom/reatom/pull/1517/artifacts/1',
  builds: [
    build('Before', 'v1001', 'd157da45f1f3f94a42cbf1d0df1fb9178b3c4587',
      'c144e1f65180e7d9b054238dfbd546c248c11642ad67f6cd95e2e525773cd5e7'),
    build('This PR', 'fix/retry-subscriptions', '7b82aed88d1e0c82602195ea4a2cf7b455278fd2',
      '1673218a44c3f9922fadf52f5c61c6a32a62a8e6360bc817a67ef8308f4e9d9b'),
  ],
  ...example('Retry and leave', 'Ready to open the list', socketCheck(1)),
  scenarios: [
    { name: 'Retry once and leave', check: socketCheck(1) },
    { name: 'Retry three times and leave', check: socketCheck(3) },
    { name: 'Leave without a retry', check: socketCheck(0) },
    { name: 'Watch save.ready and save', check: actionCheck('ready') },
    { name: 'Watch save.pending and save', check: actionCheck('pending') },
    { name: 'Watch submit.ready and submit a form', check: actionCheck('ready', true) },
    { name: 'Switch views immediately after reset', check: changeView },
  ],
}
