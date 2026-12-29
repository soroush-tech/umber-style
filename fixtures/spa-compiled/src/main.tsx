import './setup'
import { ThemeProvider } from '@umber-style/react'
import { lazy, StrictMode, Suspense, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { HomePage } from './HomePage'
import { reads } from './reads'

const LazyPage = lazy(() => import('./LazyPage'))

// A chunk each, so that the one `on('enter')` a visit runs is the one of the page visited.
const enterPages = {
  '#enter-object': lazy(() => import('./EnterObjectPage')),
  '#enter-props': lazy(() => import('./EnterPropsPage')),
  '#enter-theme': lazy(() => import('./EnterThemePage')),
}

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

/** The page is in the hash: the two builds are two folders of one server, which has no other routes. */
function App() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  const EnterPage = enterPages[hash as keyof typeof enterPages]
  const Page = EnterPage ?? (hash === '#lazy' ? LazyPage : HomePage)
  return (
    <main data-testid="app-root">
      <nav>
        <a href="#home">Home</a> <a href="#lazy">Lazy</a>
      </nav>
      <Suspense fallback={null}>
        <Page />
      </Suspense>
    </main>
  )
}

// For the tests, which ask whether the browser read the styles of a compiled base.
Object.assign(window, { reads })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider themes={{ light: {}, dark: {} }} defaultTheme="light">
      <App />
    </ThemeProvider>
  </StrictMode>
)
