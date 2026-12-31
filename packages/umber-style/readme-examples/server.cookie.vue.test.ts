// readme start
import { extractPageStyles } from '@umber-style/core'
import { readThemeChoices, themeCookie } from '@umber-style/server/cookie'
import {
  configure,
  createStyle,
  themeAttributes,
  themeScript,
  useSwitchTheme,
  type ThemeChoices,
} from '@umber-style/vue'
import { createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

// The module that the server and the browser both import. The plugin keeps each choice in a cookie.
configure({ plugins: [themeCookie()] })

const themes = {
  light: { palette: { surface: '#ffffff', text: '#1a1a1a' } },
  dark: { palette: { surface: '#101114', text: '#f2f2f2' } },
}
const { styled, ThemeProvider, cache } = createStyle(themes.light)

const Main = styled('main')(({ theme }) => ({
  backgroundColor: theme.palette.surface,
  color: theme.palette.text,
}))

function useToggle() {
  const [name, setTheme] = useSwitchTheme<typeof themes>()
  const toggle = () => setTheme(name.value === 'dark' ? 'light' : 'dark')
  return () => h('button', { onClick: toggle }, name.value ?? 'light')
}

const Toggle = defineComponent({ setup: useToggle })

export const createApp = (choices: ThemeChoices) =>
  createSSRApp({
    render: () =>
      h(ThemeProvider, { themes, defaultTheme: 'light', choices }, () =>
        h(Main, null, () => h(Toggle))
      ),
  })

// On the server, for each request: render with the choices of its Cookie header.
export async function render(cookieHeader: string | undefined) {
  const choices = readThemeChoices(cookieHeader)
  const options = { names: Object.keys(themes), defaultTheme: 'light', choices }
  const attributes = Object.entries(themeAttributes(options))
    .map(([name, value]) => ` ${name}="${value}"`)
    .join('')
  const context = {}
  const html = await renderToString(createApp(choices), context)
  const style = extractPageStyles(cache, html, { context }).tag
  // The browser needs the same choices. readThemeChoices lets no `<` through.
  const script = `<script>window.themeChoices = ${JSON.stringify(choices)};${themeScript(options)}</script>`
  return `<!doctype html><html${attributes}><head>${style}${script}</head><body><div id="root">${html}</div></body></html>`
}

// In the browser:
// createApp(window.themeChoices).mount('#root')
// readme end

// The part of the test itself.
import { nextTick } from 'vue'

// The set-up of this package's tests clears `configure` before each test: configure again, as above.
beforeEach(() => configure({ plugins: [themeCookie()] }))

/** `render` as a server runs it, with no `document`. */
async function renderOnServer(cookieHeader?: string): Promise<string> {
  vi.stubGlobal('document', undefined)
  try {
    return await render(cookieHeader)
  } finally {
    vi.unstubAllGlobals()
  }
}

it('renders the default theme with no cookie', async () => {
  const page = await renderOnServer()
  expect(page).toContain('<html data-theme="light">')
  expect(page).toContain('>light</button>')
})

it('renders the theme of the cookie, and a switch in the browser writes the cookie', async () => {
  const page = await renderOnServer('umber.umber-theme=dark')
  expect(page).toContain('<html data-theme="dark">')
  expect(page).toContain('>dark</button>')
  expect(page).toContain('window.themeChoices = {"umber-theme":"dark"};')

  const problems = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
  localStorage.setItem('umber-theme', 'dark')
  const host = document.body.appendChild(document.createElement('div'))
  host.id = 'root'
  host.innerHTML = /<div id="root">(.*)<\/div><\/body>/s.exec(page)![1]
  createApp({ 'umber-theme': 'dark' }).mount('#root')
  await nextTick()
  expect(document.cookie).toBe('umber.umber-theme=dark')
  host.querySelector('button')!.click()
  expect(document.cookie).toBe('umber.umber-theme=light')
  for (const problem of problems) expect(problem).not.toHaveBeenCalled()
})
