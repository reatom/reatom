import { mount } from '@reatom/jsx'

import { App } from './App'

const { unmount } = mount(document.getElementById('app')!, <App />)

if (import.meta.hot) {
  import.meta.hot.dispose(() => unmount())
  import.meta.hot.accept()
}
