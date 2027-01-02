import { type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { resetForTests } from '@umber-style/core/testing'
import { useSwitchTheme } from '../hooks'
import { createStyle } from '../style/createStyle'

const light = { palette: { text: '#ff0000', surface: '#ffffff' } }
const dark = { palette: { text: '#0000ff', surface: '#000000' } }
const panelThemes = {
  light: { palette: { text: '#ffff00' } },
  dark: { palette: { text: '#00ff00' } },
}

const RED = 'rgb(255, 0, 0)'
const BLUE = 'rgb(0, 0, 255)'
const YELLOW = 'rgb(255, 255, 0)'
const GREEN = 'rgb(0, 255, 0)'
const CYAN = 'rgb(0, 255, 255)'

let count = 0
const roots: Root[] = []

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  for (const root of roots.splice(0)) flushSync(() => root.unmount())
  document.head.innerHTML = ''
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('data-theme')
  localStorage.clear()
  resetForTests()
})

/** A real engine over the real document, and a styled component that counts its renders. */
function setup() {
  const prefix = `tw${++count}`
  const style = createStyle(light, { prefix })
  const counter = { renders: 0 }
  const Text = style.styled('p', { name: 'Text' })(() => {
    counter.renders++
    return { color: style.engine.refs.palette.text }
  })
  const handles: Record<string, (name: string) => void> = {}
  const Switch = ({ id, switchKey }: { id: string; switchKey?: string }) => {
    const [, setTheme] = useSwitchTheme(switchKey as string)
    handles[id] = setTheme
    return null
  }
  const App = (): ReactNode => (
    <style.ThemeProvider themes={{ light, dark }} defaultTheme="light">
      <Switch id="page" />
      <Text data-testid="page">page</Text>
      <style.ThemeProvider themes={panelThemes} defaultTheme="light" switchKey="panel">
        <Switch id="panel" switchKey="panel" />
        <Text data-testid="panel">panel</Text>
        <style.ThemeProvider
          themes={{ light: {}, dark: { palette: { text: '#00ffff' } } }}
          defaultTheme="light"
        >
          <Text data-testid="follower">follower</Text>
        </style.ThemeProvider>
      </style.ThemeProvider>
    </style.ThemeProvider>
  )
  return { ...style, App, Text, counter, handles }
}

const color = (testId: string) =>
  getComputedStyle(document.querySelector(`[data-testid="${testId}"]`) as Element).color

/** Server HTML, in the page, with its inline scripts run as the browser runs them while it parses. */
function mountServerHtml(html: string): HTMLElement {
  const host = document.createElement('div')
  document.body.appendChild(host)
  host.innerHTML = html
  for (const script of host.querySelectorAll('script')) {
    const fresh = document.createElement('script')
    fresh.textContent = script.textContent
    script.replaceWith(fresh)
  }
  return host
}

/** Firefox before 146 has no `@scope`: the rules are dropped there, as docs/browser-support.md says. */
const hasScope = 'CSSScopeRule' in window

describe('the switches in a real browser', () => {
  it('has the stored name on the panel before React runs, and shows it after hydration', async () => {
    localStorage.setItem('umber-theme:panel', 'dark')
    const { App } = setup()
    const host = mountServerHtml(renderToString(<App />))
    const panel = host.querySelector('[data-theme]') as HTMLElement
    // The script ran before React: the attribute is the stored one, not the default the server rendered.
    expect(panel.getAttribute('data-theme')).toBe('dark')
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const root = hydrateRoot(host, <App />)
    roots.push(root)
    await vi.waitFor(() => expect(color('panel')).toBe(GREEN))
    await vi.waitFor(() => expect(color('page')).toBe(RED))
    expect(error).not.toHaveBeenCalled()
    expect(panel.getAttribute('data-theme')).toBe('dark')
    error.mockRestore()
  })

  it('switches the computed variables with no styled component rendering again', () => {
    const { App, handles, counter } = setup()
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    roots.push(root)
    flushSync(() => root.render(<App />))
    expect(color('panel')).toBe(YELLOW)
    expect(color('page')).toBe(RED)
    const before = counter.renders
    flushSync(() => handles.panel('dark'))
    expect(color('panel')).toBe(GREEN)
    expect(color('page')).toBe(RED)
    flushSync(() => handles.page('dark'))
    expect(color('page')).toBe(BLUE)
    expect(color('panel')).toBe(GREEN)
    expect(counter.renders).toBe(before)
    expect(localStorage.getItem('umber-theme')).toBe('dark')
    expect(localStorage.getItem('umber-theme:panel')).toBe('dark')
  })

  it.skipIf(!hasScope)(
    'keeps the page and the panel apart, and a follower inside the panel follows the panel',
    () => {
      const { App, handles } = setup()
      const container = document.createElement('div')
      document.body.appendChild(container)
      const root = createRoot(container)
      roots.push(root)
      flushSync(() => root.render(<App />))
      // The follower changes nothing for light: it shows the panel's value.
      expect(color('follower')).toBe(YELLOW)
      flushSync(() => handles.page('dark'))
      expect(color('follower')).toBe(YELLOW)
      expect(color('page')).toBe(BLUE)
      flushSync(() => handles.panel('dark'))
      // The follower has a theme of its own for dark: it follows the nearest attribute, the panel's.
      expect(color('follower')).toBe(CYAN)
      flushSync(() => handles.panel('light'))
      expect(color('follower')).toBe(YELLOW)
      expect(color('page')).toBe(BLUE)
    }
  )
})
