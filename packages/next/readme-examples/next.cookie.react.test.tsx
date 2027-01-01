// readme start
import { StyleRegistry } from '@umber-style/next'
import { readThemeChoices, themeCookie } from '@umber-style/next/cookie'
import {
  configure,
  createStyle,
  themeAttributes,
  ThemeScript,
  useSwitchTheme,
} from '@umber-style/react'
import type { ReactNode } from 'react'

// In a 'use client' file. The plugin, in the one `configure` of the app, keeps each choice in a cookie.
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

export function Themes() {
  return (
    <ThemeProvider themes={themes} defaultTheme="light">
      <Main>
        <Toggle />
      </Main>
    </ThemeProvider>
  )
}

// app/layout.tsx, a server component: the choices of this request, on <html> and in the script.
// `StyleRegistry` gives them to every provider below.
export default async function RootLayout({ children }: { children: ReactNode }) {
  // `themeAttributes`, `ThemeScript` and `StyleRegistry` read what this call has read.
  await readThemeChoices()
  const options = { names: ['light', 'dark'], defaultTheme: 'light' }
  return (
    <html lang="en" {...themeAttributes(options)} suppressHydrationWarning>
      <head>
        <ThemeScript {...options} />
      </head>
      <body>
        <StyleRegistry>{children}</StyleRegistry>
      </body>
    </html>
  )
}

// app/page.tsx: the client component takes no choice of the request.
export function Page() {
  return <Themes />
}
// readme end

// The part of the test itself. A test loads the builds that a client component gets, so those of the
// server components stand in for them, with a request whose cookie says dark and its record.
import { renderToString } from 'react-dom/server'

vi.mock('@umber-style/next', () => import('../src/index.server'))
vi.mock('@umber-style/next/cookie', () => import('../src/cookie.server'))
vi.mock('../src/requestRecord.server', () => {
  const record = {}
  return { readRequestRecord: () => record }
})
vi.mock('next/headers', () => ({
  cookies: () => Promise.resolve({ toString: () => 'umber.umber-theme=dark' }),
}))

it('renders the theme of the cookie on <html>, in the script and in the page', async () => {
  const html = renderToString(await RootLayout({ children: <Page /> }))
  expect(html).toContain('<html lang="en" data-theme="dark">')
  expect(html).toContain('<head><script>')
  expect(html).toContain('>dark</button>')
})
