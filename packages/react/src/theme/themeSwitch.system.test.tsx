import { act, render } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { hydrateRoot } from 'react-dom/client'
import { createCache, createMemorySheet } from '@umber-style/core'
import { useSelectTheme } from '../hooks'
import { createStyle } from '../style/createStyle'

// A switch that follows the device (`'system'`), and `useSelectTheme`, its picker.

const light = { palette: { text: '#111111', surface: '#ffffff' } }
const dark = { palette: { text: '#eeeeee', surface: '#000000' } }
const themes = { light, dark }

const stored = new Map<string, string>()
const listeners = new Set<() => void>()
const device = { isDark: false }
let count = 0

beforeEach(() => {
  stored.clear()
  listeners.clear()
  device.isDark = false
  vi.stubGlobal('localStorage', {
    setItem: (key: string, value: string) => stored.set(key, value),
    getItem: (key: string) => stored.get(key) ?? null,
    removeItem: (key: string) => stored.delete(key),
  })
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return device.isDark
    },
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  }))
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.documentElement.removeAttribute('data-theme')
})

function setDevice(isDark: boolean) {
  act(() => {
    device.isDark = isDark
    for (const listener of listeners) listener()
  })
}

/** A provider of its own, and a probe of `useSelectTheme` that writes what it gives with the text color. */
function setup(key?: string) {
  const prefix = `sy${++count}`
  const style = createStyle(light, {
    prefix,
    cache: createCache({ hasLayers: true, prefix, sheet: createMemorySheet() }),
  })
  const setters: ((name: string) => void)[] = []
  const Probe = () => {
    const [current, setTheme, names] = useSelectTheme(key)
    setters.push(setTheme)
    return (
      <output>{`${current ?? 'none'} ${style.useTheme().palette.text} ${names.join()}`}</output>
    )
  }
  return { ...style, Probe, setters }
}

describe('a switch of the page that follows the device', () => {
  it('goes system, light, dark and back, and follows the device only on system', () => {
    // What no one chose: a script of an earlier release, or a server.
    document.documentElement.setAttribute('data-theme', 'dark')
    const { ThemeProvider, Probe, setters } = setup()
    const { container, unmount } = render(
      <ThemeProvider themes={themes} system>
        <Probe />
      </ThemeProvider>
    )
    const root = document.documentElement
    const choose = (name: string) => act(() => setters.at(-1)?.(name))
    expect(container.textContent).toBe('system #111111 light,dark,system')
    expect(root.hasAttribute('data-theme')).toBe(false)
    setDevice(true)
    expect(container.textContent).toBe('system #eeeeee light,dark,system')
    choose('light')
    expect(container.textContent).toBe('light #111111 light,dark,system')
    expect(root.getAttribute('data-theme')).toBe('light')
    expect(listeners.size).toBe(0)
    choose('dark')
    expect(stored.get('umber-theme')).toBe('dark')
    choose('system')
    expect(stored.size).toBe(0)
    expect(root.hasAttribute('data-theme')).toBe(false)
    expect(container.textContent).toBe('system #eeeeee light,dark,system')
    setDevice(false)
    expect(container.textContent).toBe('system #111111 light,dark,system')
    unmount()
    expect(listeners.size).toBe(0)
  })

  it('shows the light theme where there is no matchMedia', () => {
    vi.stubGlobal('matchMedia', undefined)
    const { ThemeProvider, Probe } = setup()
    const { container } = render(
      <ThemeProvider themes={themes} system>
        <Probe />
      </ThemeProvider>
    )
    expect(container.textContent).toBe('system #111111 light,dark,system')
  })

  it('follows the device from a named default once system is chosen, with the name on <html>', () => {
    const { ThemeProvider, Probe, setters } = setup()
    const { container } = render(
      <ThemeProvider themes={themes} defaultTheme="dark" system>
        <Probe />
      </ThemeProvider>
    )
    const root = document.documentElement
    expect(container.textContent).toBe('none #eeeeee light,dark,system')
    expect(listeners.size).toBe(0)
    act(() => setters.at(-1)?.('system'))
    expect(container.textContent).toBe('system #111111 light,dark,system')
    expect(root.getAttribute('data-theme')).toBe('system')
    expect(stored.get('umber-theme')).toBe('system')
    setDevice(true)
    expect(root.getAttribute('data-theme')).toBe('system')
    expect(container.textContent).toBe('system #eeeeee light,dark,system')
    act(() => setters.at(-1)?.('light'))
    expect(root.getAttribute('data-theme')).toBe('light')
    expect(listeners.size).toBe(0)
  })

  it('takes a stored system on mount, not the default on the panel', () => {
    stored.set('umber-theme:panel', 'system')
    device.isDark = true
    const { ThemeProvider, Probe } = setup('panel')
    const { container } = render(
      <ThemeProvider themes={themes} defaultTheme="light">
        <ThemeProvider themes={themes} defaultTheme="light" switchKey="panel" system>
          <Probe />
        </ThemeProvider>
      </ThemeProvider>
    )
    expect(container.querySelector('output')?.textContent).toBe('system #eeeeee light,dark,system')
    expect(container.firstElementChild?.getAttribute('data-theme')).toBe('system')
  })

  it('offers no system without a light and a dark theme', () => {
    const { ThemeProvider, Probe } = setup()
    const { container } = render(
      <ThemeProvider themes={{ pink: light, blue: dark }}>
        <Probe />
      </ThemeProvider>
    )
    expect(container.textContent).toBe('none #111111 pink,blue')
  })

  it('hydrates the server markup with no mismatch, then reports system and the names', async () => {
    device.isDark = true
    const { ThemeProvider, Probe } = setup()
    const app = (
      <ThemeProvider themes={themes} system>
        <Probe />
      </ThemeProvider>
    )
    const host = document.createElement('div')
    host.innerHTML = renderToString(app)
    expect(host.textContent).toContain('none #111111 ')
    document.body.appendChild(host)
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const root = await act(async () => hydrateRoot(host, app))
    expect(host.querySelector('output')?.textContent).toBe('system #eeeeee light,dark,system')
    expect(error).not.toHaveBeenCalled()
    act(() => root.unmount())
    host.remove()
  })
})

describe('a panel that follows the device', () => {
  it('has no attribute while following, and shows the theme of the device', () => {
    device.isDark = true
    const { ThemeProvider, Probe, setters } = setup('panel')
    const { container } = render(
      <ThemeProvider themes={themes} defaultTheme="light">
        <ThemeProvider themes={themes} defaultTheme="system" switchKey="panel">
          <Probe />
        </ThemeProvider>
      </ThemeProvider>
    )
    const wrapper = container.firstElementChild as HTMLElement
    const output = () => container.querySelector('output')?.textContent
    expect(wrapper.hasAttribute('data-theme')).toBe(false)
    expect(output()).toBe('system #eeeeee light,dark,system')
    act(() => setters.at(-1)?.('light'))
    expect(wrapper.getAttribute('data-theme')).toBe('light')
    act(() => setters.at(-1)?.('system'))
    expect(wrapper.hasAttribute('data-theme')).toBe(false)
    expect(stored.size).toBe(0)
    expect(output()).toBe('system #eeeeee light,dark,system')
  })
})
