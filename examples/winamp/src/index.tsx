import { mount } from '@reatom/jsx'

import { App } from './App'
import { startOffline } from './offline'

// The MISC menu reports registration and cache errors.
if (import.meta.env.PROD) void startOffline().catch(console.warn)

const { unmount } = mount(document.getElementById('app')!, <App />)

if (import.meta.hot) {
  import.meta.hot.dispose(() => unmount())
  import.meta.hot.accept()
}
