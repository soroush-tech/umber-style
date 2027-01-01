// readme start
import {
  configure,
  createStyle,
  themeAttributes,
  ThemeScript,
  useSwitchTheme,
} from '@umber-style/react'
import { themeCookie } from '@umber-style/server/cookie'
import { withThemeCookies } from '@umber-style/server/request' // in the server's module only
import { renderToStaticMarkup, renderToString } from 'react-dom/server'

// The module that the server and the browser both import. The plugin keeps each choice in a cookie.
configure({ plugins: [themeCookie()] })

const themes = {
  light: { palette: { surface: '#ffffff', text: '#1a1a1a' } },
  dark: { palette: { surface: '#101114', text: '#f2f2f2' } },
}
const { styled, ThemeProvider } = createStyle(themes.light)

const Main = styled('main')(({ theme }) => ({
  backgroundColor: theme.palette.surface,
  color: theme.palette.text,
}))

function Toggle() {
  const [name, setTheme] = useSwitchTheme<typeof themes>()
  return (
    <button onClick={() => setTheme(name === 'dark' ? 'light' : 'dark')}>{name ?? 'light'}</button>
  )
}

export const App = () => (
  <ThemeProvider themes={themes} defaultTheme="light">
    <Main>
      <Toggle />
    </Main>
  </ThemeProvider>
)

// The server's own module, which the browser never loads: render each request with its Cookie header.
export function render(cookieHeader: string | undefined) {
  const options = { names: Object.keys(themes), defaultTheme: 'light' }
  // What renders with the cookies of this request is called inside: `themeAttributes`, `ThemeScript` and
  // the providers read them there.
  return withThemeCookies(cookieHeader, () => {
    const attributes = Object.entries(themeAttributes(options))
      .map(([name, value]) => ` ${name}="${value}"`)
      .join('')
    const script = renderToStaticMarkup(<ThemeScript {...options} />)
    const html = renderToString(<App />)
    return `<!doctype html><html${attributes}><head>${script}</head><body><div id="root">${html}</div></body></html>`
  })
}

// In the browser:
// hydrateRoot(document.getElementById('root')!, <App />)
// readme end

// The imports of the test itself.
import { act } from 'react'
import { hydrateRoot } from 'react-dom/client'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

// The set-up of this package's tests clears `configure` before each test: configure again, as above.
beforeEach(() => configure({ plugins: [themeCookie()] }))

afterEach(() => vi.unstubAllGlobals())

/** `render` as a server runs it, with no `document`. */
function renderOnServer(cookieHeader?: string): string {
  vi.stubGlobal('document', undefined)
  const page = render(cookieHeader)
  vi.unstubAllGlobals()
  return page
}

it('renders the default theme with no cookie', () => {
  const page = renderOnServer()
  expect(page).toContain('<html data-theme="light">')
  expect(page).toContain('>light</button>')
})

it('renders the theme of the cookie, and a switch in the browser writes the cookie', async () => {
  const page = renderOnServer('umber.umber-theme=dark')
  expect(page).toContain('<html data-theme="dark" data-umber-choices="umber-theme=dark">')
  expect(page).toContain('>dark</button>')

  const problems = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
  localStorage.setItem('umber-theme', 'dark')
  const host = document.body.appendChild(document.createElement('div'))
  host.innerHTML = /<div id="root">(.*)<\/div><\/body>/s.exec(page)![1]
  // `<html>` as the server sent it: the plugin reads the choices of the page there.
  document.documentElement.setAttribute('data-umber-choices', 'umber-theme=dark')
  await act(async () => {
    hydrateRoot(host, <App />)
  })
  expect(document.cookie).toBe('umber.umber-theme=dark')
  await act(async () => host.querySelector('button')!.click())
  expect(document.cookie).toBe('umber.umber-theme=light')
  for (const problem of problems) expect(problem).not.toHaveBeenCalled()
})
