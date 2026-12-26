import './setup'
import { ThemeProvider } from '@umber-style/react'
import { lazy, StrictMode, Suspense, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { HomePage } from './HomePage'
import { reads } from './reads'

const LazyPage = lazy(() => import('./LazyPage'))

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

/** The page is in the hash: the two builds are two folders of one server, which has no other routes. */
function App() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  return (
    <main data-testid="app-root">
      <nav>
        <a href="#home">Home</a> <a href="#lazy">Lazy</a>
      </nav>
      <Suspense fallback={null}>{hash === '#lazy' ? <LazyPage /> : <HomePage />}</Suspense>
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
