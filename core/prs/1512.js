import { compareD157 } from '../embedded.js'
import { example } from '../revisit.js'

const snapshot = (mode) => ({ action, atom, computed, deatomize }) => {
  const draft = atom('Buy milk')
  const clear = action(() => draft.set(''))
  const selected = computed(() => clear)
  const command = mode === 'direct' ? clear : mode === 'twice' ? computed(() => selected) : selected
  const menu = deatomize({ command })
  if (mode === 'json') JSON.stringify(menu)
  return {
    value: draft() || 'Draft deleted',
    ok: draft() === 'Buy milk' && menu.command === clear,
    text: menu.command === clear ? 'Command kept' : 'Command lost',
  }
}

export default {
  title: 'Does reading the menu delete a draft?',
  summary: 'The selected command clears the draft. A snapshot should keep the command without running it.',
  evidenceLabel: 'the pull request',
  artifact: 'https://github.com/reatom/reatom/pull/1512',
  builds: compareD157(
    'fix/deatomize-action',
    '8a75cd3d2a2959b9e4342ec0bebeadfe4cc2d5cc',
    '3ddb6f937e7ed4473f0c38949b001388626f1e5fcf360f03815ed70094ea21cf',
  ),
  ...example('Read the menu', 'Buy milk', snapshot('selected')),
  scenarios: [
    { name: 'Read the selected command', check: snapshot('selected') },
    { name: 'Read through two computed values', check: snapshot('twice') },
    { name: 'Read an action directly', check: snapshot('direct') },
    { name: 'Also write the snapshot to JSON', check: snapshot('json'),
      group: { area: 'Known limit · JSON needs #1507', expanded: true } },
  ],
}
