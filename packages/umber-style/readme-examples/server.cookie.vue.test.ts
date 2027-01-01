// readme start
import { extractPageStyles } from '@umber-style/core'
import { themeCookie } from '@umber-style/server/cookie'
import { withThemeCookies } from '@umber-style/server/request' // in the server's module only
import {
  configure,
  createStyle,
  themeAttributes,
  themeScript,
  useSwitchTheme,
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

export const createApp = () =>
  createSSRApp({
    render: () =>
      h(ThemeProvider, { themes, defaultTheme: 'light' }, () => h(Main, null, () => h(Toggle))),
  })

// The server's own module, which the browser never loads: render each request with its Cookie header.
export function render(cookieHeader: string | undefined) {
  const options = { names: Object.keys(themes), defaultTheme: 'light' }
  // What renders with the cookies of this request is called inside: the providers, `themeAttributes` and
  // `themeScript` read them there.
  return withThemeCookies(cookieHeader, async () => {
    const context = {}
    const html = await renderToString(createApp(), context)
    const attributes = Object.entries(themeAttributes(options))
      .map(([name, value]) => ` ${name}="${value}"`)
      .join('')
    const style = extractPageStyles(cache, html, { context }).tag
    const script = `<script>${themeScript(options)}</script>`
    return `<!doctype html><html${attributes}><head>${style}${script}</head><body><div id="root">${html}</div></body></html>`
  })
}

// In the browser:
// createApp().mount('#root')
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
  expect(page).toContain('<html data-theme="dark" data-umber-choices="umber-theme=dark">')
  expect(page).toContain('>dark</button>')

  const problems = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
  localStorage.setItem('umber-theme', 'dark')
  const host = document.body.appendChild(document.createElement('div'))
  host.id = 'root'
  host.innerHTML = /<div id="root">(.*)<\/div><\/body>/s.exec(page)![1]
  // `<html>` as the server sent it: the plugin reads the choices of the page there.
  document.documentElement.setAttribute('data-umber-choices', 'umber-theme=dark')
  createApp().mount('#root')
  await nextTick()
  expect(document.cookie).toBe('umber.umber-theme=dark')
  host.querySelector('button')!.click()
  expect(document.cookie).toBe('umber.umber-theme=light')
  for (const problem of problems) expect(problem).not.toHaveBeenCalled()
})
