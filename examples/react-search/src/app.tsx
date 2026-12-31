import { MantineProvider } from '@mantine/core'
import { MainAppShell } from './components/layout/AppShell'
import { ConsentBanner } from './components/layout/ConsentBanner'
import { SearchPage } from './components/search'
import IssuePage from './components/issue/IssuePage'
import { currentPageAtom } from './navigation/model'
import { reatomComponent } from '@reatom/react'

export const App = reatomComponent(() => {
  const currentPage = currentPageAtom()
  return (
    <>
      <MantineProvider>
        <MainAppShell>
          {currentPage === 'search' && <SearchPage />}
          {currentPage === 'issueDetail' && <IssuePage />}
        </MainAppShell>
        <ConsentBanner />
      </MantineProvider>
    </>
  )
})
