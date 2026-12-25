import { act, render } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { createCache, createMemorySheet } from '@umber-style/core'
import { useSwitchTheme } from '../hooks'
import { createStyle } from '../style/createStyle'

const light = { palette: { text: '#111111', surface: '#ffffff' } }
const dark = { palette: { text: '#eeeeee', surface: '#000000' } }
const themes = { light, dark }

let count = 0

function setup(options: { nonce?: string } = {}) {
  const prefix = `sw${++count}`
  const sheet = createMemorySheet()
  const style = createStyle(light, {
    prefix,
    cache: createCache({ hasLayers: true, prefix, sheet, ...options }),
  })
  const counter = { renders: 0 }
  const Box = style.styled('div', { name: 'Box' })(({ theme }) => {
    counter.renders++
    return { color: theme.palette.text }
  })
  return { ...style, Box, counter, sheet }
}

/** Reads the name of a switch and the text color of the theme, and gives `setTheme` to the test. */
function createProbe(
  useTheme: () => typeof light,
  key?: string
): { Probe: () => React.ReactElement; setters: ((name: string) => void)[]; names: unknown[] } {
  const setters: ((name: string) => void)[] = []
  const names: unknown[] = []
  const Probe = () => {
    const [name, setTheme] = useSwitchTheme(key as string)
    setters.push(setTheme)
    names.push(name)
    return (
      <output data-key={key ?? 'page'}>{`${name ?? 'none'} ${useTheme().palette.text}`}</output>
    )
  }
  return { Probe, setters, names }
}

const stored = new Map<string, string>()

beforeEach(() => {
  stored.clear()
  vi.stubGlobal('localStorage', {
    setItem: (key: string, value: string) => stored.set(key, value),
    getItem: (key: string) => stored.get(key) ?? null,
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.documentElement.removeAttribute('data-theme')
})

describe('the switch of the page', () => {
  it('takes the name that a script put on <html>, and shows its theme with the name', () => {
    document.documentElement.setAttribute('data-theme', 'dark')
    const { ThemeProvider, useTheme } = setup()
    const { Probe, names } = createProbe(useTheme)
    const { container } = render(
      <ThemeProvider themes={themes} defaultTheme="light">
        <Probe />
      </ThemeProvider>
    )
    expect(names[0]).toBeUndefined()
    expect(container.textContent).toBe('dark #eeeeee')
  })

  it('restores the stored choice of a page that no script ran for', () => {
    stored.set('umber-theme', 'dark')
    const { ThemeProvider, useTheme } = setup()
    const { Probe } = createProbe(useTheme)
    const { container } = render(
      <ThemeProvider themes={themes} defaultTheme="light">
        <Probe />
      </ThemeProvider>
    )
    expect(container.textContent).toBe('dark #eeeeee')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('restores the stored choice in the commit of the first render, before the next task', async () => {
    stored.set('umber-theme', 'dark')
    const { ThemeProvider, useTheme } = setup()
    const { Probe } = createProbe(useTheme)
    const container = document.createElement('div')
    document.body.appendChild(container)
    const log: string[] = []
    const observer = new MutationObserver(() => {
      log.push(`attribute ${document.documentElement.getAttribute('data-theme')}`)
      log.push(`text ${container.textContent}`)
    })
    observer.observe(document.documentElement, { attributes: true })
    const environment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    environment.IS_REACT_ACT_ENVIRONMENT = false
    const root = createRoot(container)
    let isQueued = false
    function Marker() {
      // Queued in the render, so it runs after the task of the commit: what the log holds before it was done in that task.
      if (!isQueued) setImmediate(() => log.push('next task'))
      isQueued = true
      return null
    }
    root.render(
      <ThemeProvider themes={themes} defaultTheme="light">
        <Probe />
        <Marker />
      </ThemeProvider>
    )
    await vi.waitFor(() => expect(log).toContain('next task'))
    await new Promise((resolve) => setTimeout(resolve, 20))
    observer.disconnect()
    environment.IS_REACT_ACT_ENVIRONMENT = true
    root.unmount()
    container.remove()
    expect(log).toEqual(['attribute dark', 'text dark #eeeeee', 'next task'])
  })

  it('restores the stored choice of a panel, over the default it rendered', () => {
    stored.set('umber-theme:panel', 'dark')
    const { ThemeProvider, useTheme } = setup()
    const { Probe } = createProbe(useTheme, 'panel')
    const { container } = render(
      <ThemeProvider themes={themes} defaultTheme="light">
        <ThemeProvider themes={{ light, dark }} defaultTheme="light" switchKey="panel">
          <Probe />
        </ThemeProvider>
      </ThemeProvider>
    )
    expect((container.firstElementChild as HTMLElement).getAttribute('data-theme')).toBe('dark')
    expect(container.querySelector('output')?.textContent).toBe('dark #eeeeee')
  })

  it('shows the default while nothing is chosen, and writes it on <html>', () => {
    const { ThemeProvider, useTheme } = setup()
    const { Probe } = createProbe(useTheme)
    const { container } = render(
      <ThemeProvider themes={themes} defaultTheme="light">
        <Probe />
      </ThemeProvider>
    )
    expect(container.textContent).toBe('light #111111')
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
  })

  it('reports the default of a page that no script ran for, and follows the defaultTheme prop', () => {
    const { ThemeProvider, useTheme } = setup()
    const { Probe } = createProbe(useTheme)
    const app = (name: string) => (
      <ThemeProvider themes={themes} defaultTheme={name as 'light'}>
        <Probe />
      </ThemeProvider>
    )
    const { container, rerender } = render(app('dark'))
    expect(container.textContent).toBe('dark #eeeeee')
    rerender(app('light'))
    expect(container.textContent).toBe('light #111111')
    expect(stored.size).toBe(0)
  })

  it('sets the name: stores it, writes <html>, and renders no styled component again', () => {
    const { ThemeProvider, useTheme, Box, counter } = setup()
    const { Probe, setters } = createProbe(useTheme)
    const { container } = render(
      <ThemeProvider themes={themes} defaultTheme="light">
        <Box>box</Box>
        <Probe />
      </ThemeProvider>
    )
    const before = counter.renders
    act(() => setters[0]('dark'))
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(stored.get('umber-theme')).toBe('dark')
    expect(container.querySelector('output')?.textContent).toBe('dark #eeeeee')
    expect(counter.renders).toBe(before)
  })

  it('writes the attribute and the storage key that the set names', () => {
    const { ThemeProvider } = setup()
    const Switcher = () => {
      const [, setTheme] = useSwitchTheme()
      return <button onClick={() => setTheme('dark')}>dark</button>
    }
    const { getByText } = render(
      <ThemeProvider themes={themes} defaultTheme="light" attribute="data-mode" storageKey="mine">
        <Switcher />
      </ThemeProvider>
    )
    act(() => getByText('dark').click())
    expect(document.documentElement.getAttribute('data-mode')).toBe('dark')
    expect(stored.get('mine')).toBe('dark')
  })

  it('ignores a name that the set does not have, with a warning in development', () => {
    vi.stubEnv('NODE_ENV', 'development')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { ThemeProvider, useTheme } = setup()
    const { Probe, setters } = createProbe(useTheme)
    const { container } = render(
      <ThemeProvider themes={themes} defaultTheme="light">
        <Probe />
      </ThemeProvider>
    )
    act(() => setters[0]('sepia'))
    expect(container.textContent).toBe('light #111111')
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"sepia" is not one of the names'))
    vi.unstubAllEnvs()
  })

  it('stops holding the switch when the provider unmounts', () => {
    vi.stubEnv('NODE_ENV', 'development')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { ThemeProvider, useTheme } = setup()
    const { Probe, setters } = createProbe(useTheme)
    const { unmount } = render(
      <ThemeProvider themes={themes} defaultTheme="light">
        <Probe />
      </ThemeProvider>
    )
    unmount()
    setters[0]('dark')
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('no ThemeProvider holds the switch'))
    vi.unstubAllEnvs()
  })

  it('follows the theme prop when it is given, and ignores the switch', () => {
    const { ThemeProvider, useTheme } = setup()
    const { Probe, setters } = createProbe(useTheme)
    const app = (name: 'light' | 'dark') => (
      <ThemeProvider themes={themes} defaultTheme="light" theme={name}>
        <Probe />
      </ThemeProvider>
    )
    const { container, rerender } = render(app('dark'))
    expect(container.textContent).toBe('dark #eeeeee')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    act(() => setters[0]('light'))
    expect(container.textContent).toBe('dark #eeeeee')
    expect(stored.get('umber-theme')).toBe('light')
    rerender(app('light'))
    expect(container.textContent).toBe('light #111111')
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
  })

  it('gives the name of a controlled provider to the hook, undefined in a server render', () => {
    const { ThemeProvider, useTheme } = setup()
    const { Probe } = createProbe(useTheme)
    const app = (
      <ThemeProvider themes={themes} defaultTheme="light" theme="dark">
        <Probe />
      </ThemeProvider>
    )
    expect(renderToString(app)).toContain('none')
    const { container } = render(app)
    expect(container.textContent).toBe('dark #eeeeee')
  })

  it('shows the stored choice again when the provider stops being controlled', () => {
    const { ThemeProvider, useTheme } = setup()
    const { Probe, setters } = createProbe(useTheme)
    const app = (theme?: 'dark') => (
      <ThemeProvider themes={themes} defaultTheme="light" theme={theme}>
        <Probe />
      </ThemeProvider>
    )
    const { container, rerender } = render(app('dark'))
    act(() => setters[0]('light'))
    rerender(app())
    expect(container.textContent).toBe('light #111111')
  })

  it('does not take what <html> holds for a controlled provider', () => {
    document.documentElement.setAttribute('data-theme', 'dark')
    const { ThemeProvider, useTheme } = setup()
    const { Probe } = createProbe(useTheme)
    const { container } = render(
      <ThemeProvider themes={themes} defaultTheme="light" theme="light">
        <Probe />
      </ThemeProvider>
    )
    expect(container.textContent).toBe('light #111111')
  })
})

describe('the switch of a nested provider', () => {
  const panel = { light: { palette: { text: '#aa0000' } }, dark: { palette: { text: '#00aaaa' } } }

  it('renders its default on its wrapper, with no script in the browser, and sets a name on the wrapper', () => {
    const { ThemeProvider, useTheme, Box, counter } = setup()
    const { Probe, setters } = createProbe(useTheme, 'panel')
    const { container } = render(
      <ThemeProvider themes={themes} defaultTheme="light">
        <ThemeProvider themes={panel} defaultTheme="light" switchKey="panel">
          <Box>box</Box>
          <Probe />
        </ThemeProvider>
      </ThemeProvider>
    )
    const wrapper = container.firstElementChild as HTMLElement
    expect(wrapper.getAttribute('data-theme')).toBe('light')
    expect(wrapper.querySelector('script')).toBeNull()
    expect(container.querySelector('output')?.textContent).toBe('light #aa0000')
    const before = counter.renders
    act(() => setters[0]('dark'))
    expect(wrapper.getAttribute('data-theme')).toBe('dark')
    expect(stored.get('umber-theme:panel')).toBe('dark')
    expect(container.querySelector('output')?.textContent).toBe('dark #00aaaa')
    expect(counter.renders).toBe(before)
  })

  it('takes the name that the script put on its wrapper', () => {
    document.documentElement.setAttribute('data-theme', 'dark')
    const { ThemeProvider, useTheme } = setup()
    const { Probe } = createProbe(useTheme, 'panel')
    const markup = renderToString(
      <ThemeProvider themes={themes} defaultTheme="light">
        <ThemeProvider themes={panel} defaultTheme="light" switchKey="panel">
          <Probe />
        </ThemeProvider>
      </ThemeProvider>
    )
    const host = document.createElement('div')
    host.innerHTML = markup
    document.body.appendChild(host)
    // What the script did before the app ran.
    host.querySelector('[data-theme]')?.setAttribute('data-theme', 'dark')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    act(() => {
      hydrateRoot(
        host,
        <ThemeProvider themes={themes} defaultTheme="light">
          <ThemeProvider themes={panel} defaultTheme="light" switchKey="panel">
            <Probe />
          </ThemeProvider>
        </ThemeProvider>
      )
    })
    expect(host.querySelector('output')?.textContent).toBe('dark #00aaaa')
    host.remove()
  })

  it('has a switch independent of the page, and a follower inside it', () => {
    const { ThemeProvider, useTheme } = setup()
    const page = createProbe(useTheme)
    const own = createProbe(useTheme, 'panel')
    const { container } = render(
      <ThemeProvider themes={themes} defaultTheme="light">
        <page.Probe />
        <ThemeProvider themes={panel} defaultTheme="light" switchKey="panel">
          <own.Probe />
          <ThemeProvider themes={{ light: {}, dark: {} }} defaultTheme="light">
            <i data-testid="follower" />
          </ThemeProvider>
        </ThemeProvider>
      </ThemeProvider>
    )
    act(() => page.setters[0]('dark'))
    const [pageOutput, panelOutput] = [...container.querySelectorAll('output')]
    expect(pageOutput.textContent).toBe('dark #eeeeee')
    expect(panelOutput.textContent).toBe('light #aa0000')
    act(() => own.setters[0]('dark'))
    expect(pageOutput.textContent).toBe('dark #eeeeee')
    expect(panelOutput.textContent).toBe('dark #00aaaa')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('has no attribute for system until a name is chosen, and follows the theme prop', () => {
    const { ThemeProvider, useTheme } = setup()
    const { Probe, setters } = createProbe(useTheme, 'panel')
    const { container } = render(
      <ThemeProvider themes={themes} defaultTheme="light">
        <ThemeProvider themes={panel} defaultTheme="system" switchKey="panel">
          <Probe />
        </ThemeProvider>
      </ThemeProvider>
    )
    const wrapper = container.firstElementChild as HTMLElement
    expect(wrapper.hasAttribute('data-theme')).toBe(false)
    act(() => setters[0]('dark'))
    expect(wrapper.getAttribute('data-theme')).toBe('dark')
  })

  it('renders the script with the nonce of the cache, and its text for the names of the set', () => {
    const { ThemeProvider } = setup({ nonce: 'abc' })
    const markup = renderToString(
      <ThemeProvider themes={themes} defaultTheme="light">
        <ThemeProvider themes={panel} defaultTheme="light" switchKey="panel">
          <i />
        </ThemeProvider>
      </ThemeProvider>
    )
    expect(markup).toContain('<script nonce="abc">')
    expect(markup).toContain('"key":"umber-theme:panel"')
  })
})
